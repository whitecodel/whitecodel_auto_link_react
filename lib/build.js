const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const projectRoot = process.cwd();

function isExpoProject() {
  const appJson = path.join(projectRoot, 'app.json');
  const appConfigJs = path.join(projectRoot, 'app.config.js');
  const appConfigTs = path.join(projectRoot, 'app.config.ts');
  if (fs.existsSync(appJson)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(appJson, 'utf8'));
      if (pkg.expo) return true;
    } catch (_) {}
  }
  if (fs.existsSync(appConfigJs) || fs.existsSync(appConfigTs)) {
    try {
      const pkg = require(path.join(projectRoot, 'package.json'));
      if (pkg.dependencies && pkg.dependencies.expo) return true;
    } catch (_) {}
  }
  return false;
}

function hasAndroidDir() {
  return fs.existsSync(path.join(projectRoot, 'android'));
}

function hasIosDir() {
  return fs.existsSync(path.join(projectRoot, 'ios'));
}

function getAndroidApkPath(releaseType) {
  const base = path.join(projectRoot, 'android', 'app', 'build', 'outputs', 'apk');
  if (releaseType === 'release') {
    return path.join(base, 'release', 'app-release.apk');
  }
  return path.join(base, 'debug', 'app-debug.apk');
}

function getIosAppName() {
  const iosDir = path.join(projectRoot, 'ios');
  try {
    const entries = fs.readdirSync(iosDir);
    const xcodeproj = entries.find((f) => f.endsWith('.xcodeproj'));
    if (xcodeproj) {
      const pbxPath = path.join(iosDir, xcodeproj, 'project.pbxproj');
      const content = fs.readFileSync(pbxPath, 'utf8');
      const nameMatch = content.match(/PRODUCT_NAME = ([^;]+);/);
      if (nameMatch) return nameMatch[1].trim().replace(/^"(.*)"$/, '$1');
    }
  } catch (_) {}
  return 'app';
}

function getIosWorkspace() {
  const iosDir = path.join(projectRoot, 'ios');
  const entries = fs.readdirSync(iosDir);
  const ws = entries.find((f) => f.endsWith('.xcworkspace'));
  return ws ? path.join(iosDir, ws) : null;
}

function runCommand(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, {
      stdio: opts.silent ? 'pipe' : 'inherit',
      shell: opts.shell || false,
      cwd: opts.cwd || projectRoot,
      env: { ...process.env, ...opts.env },
    });
    proc.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`Command failed with exit code ${code}`))));
    proc.on('error', reject);
  });
}

/**
 * Build Android APK (React Native or Expo)
 */
async function buildApk(releaseType, log) {
  const variant = releaseType === 'release' ? 'release' : 'debug';
  log.info(`Info: Building ${releaseType} APK... 🔨`);

  if (isExpoProject()) {
    if (!hasAndroidDir()) {
      await runCommand('npx', ['expo', 'prebuild', '--platform', 'android'], { cwd: projectRoot });
    }
    await runCommand('npx', ['expo', 'run:android', '--variant', variant, '--no-bundler'], { cwd: projectRoot });
  } else {
    const androidDir = path.join(projectRoot, 'android');
    const gradlew = path.join(androidDir, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
    if (!fs.existsSync(gradlew)) {
      throw new Error('Android project not found. Run from React Native project root.');
    }
    const task = releaseType === 'release' ? 'assembleRelease' : 'assembleDebug';
    await runCommand(gradlew, [task], { cwd: androidDir, shell: true });
  }

  const apkPath = getAndroidApkPath(releaseType);
  if (!fs.existsSync(apkPath)) {
    throw new Error(`APK not found at ${apkPath}`);
  }
  log.info('Info: APK Build Completed Successfully');
  return apkPath;
}

/**
 * Build iOS IPA (React Native or Expo). Requires macOS and Xcode.
 */
async function buildIpa(releaseType, log) {
  if (os.platform() !== 'darwin') {
    throw new Error('iOS build requires macOS.');
  }

  if (isExpoProject() && !hasIosDir()) {
    await runCommand('npx', ['expo', 'prebuild', '--platform', 'ios'], { cwd: projectRoot });
  }

  const appName = getIosAppName();
  const config = releaseType === 'release' ? 'Release' : 'Debug';
  const iosDir = path.join(projectRoot, 'ios');
  const scheme = appName;

  log.info(`Info: Building ${releaseType} IPA... 🔨`);

  const workspacePath = getIosWorkspace();
  const hasWorkspace = workspacePath && fs.existsSync(workspacePath);
  const xcodeArgs = hasWorkspace
    ? ['-workspace', path.basename(workspacePath), '-scheme', scheme, '-configuration', config, '-sdk', 'iphoneos', '-derivedDataPath', 'build', 'clean', 'build']
    : ['-project', `${appName}.xcodeproj`, '-scheme', scheme, '-configuration', config, '-sdk', 'iphoneos', '-derivedDataPath', 'build', 'clean', 'build'];

  await runCommand('xcodebuild', xcodeArgs, { cwd: iosDir });

  const productsPath = path.join(iosDir, 'build', 'Build', 'Products', `${config}-iphoneos`);
  let appPath = path.join(productsPath, `${appName}.app`);
  if (!fs.existsSync(appPath)) {
    const dirs = fs.readdirSync(productsPath, { withFileTypes: true });
    const firstApp = dirs.find((d) => d.isDirectory() && d.name.endsWith('.app'));
    if (firstApp) appPath = path.join(productsPath, firstApp.name);
  }
  if (!fs.existsSync(appPath)) {
    throw new Error(`.app not found in ${productsPath}`);
  }

  const payloadDir = path.join(projectRoot, 'Payload');
  const ipaName = `${appName}.ipa`;
  const ipaPath = path.join(projectRoot, ipaName);

  if (fs.existsSync(payloadDir)) fs.rmSync(payloadDir, { recursive: true });
  fs.mkdirSync(payloadDir, { recursive: true });
  const destApp = path.join(payloadDir, path.basename(appPath));
  copyRecursiveSync(appPath, destApp);

  await runCommand('zip', ['-r', '-y', ipaName, 'Payload'], { cwd: projectRoot, shell: false });
  fs.rmSync(payloadDir, { recursive: true });

  log.info('Info: IPA Build Completed Successfully');
  return ipaPath;
}

function copyRecursiveSync(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursiveSync(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
  }
}

module.exports = {
  isExpoProject,
  hasAndroidDir,
  hasIosDir,
  getAndroidApkPath,
  getIosAppName,
  getIosWorkspace,
  buildApk,
  buildIpa,
};
