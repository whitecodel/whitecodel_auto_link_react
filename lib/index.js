const chalk = require('chalk');
const inquirer = require('inquirer');
const path = require('path');
const fs = require('fs');
const { getToken, saveToken, removeToken } = require('./token');
const { uploadFile, uploadFromUrl } = require('./upload');
const { buildApk, buildIpa, isExpoProject } = require('./build');

const error = (msg) => chalk.bold.red(msg);
const info = (msg) => chalk.bold.blue(msg);
const log = { info: (m) => console.log(info(m)), error: (m) => console.error(error(m)) };

function formatPath(inputPath) {
  let p = (inputPath || '').trim();
  if ((p.startsWith("'") && p.endsWith("'")) || (p.startsWith('"') && p.endsWith('"'))) {
    p = p.slice(1, -1);
  }
  if (!path.isAbsolute(p)) {
    p = path.resolve(process.cwd(), p);
  }
  return p.replace(/\\ /g, ' ');
}

async function startProcess(token, releaseType, buildType) {
  const finalResult = [];

  if (buildType === 'apk') {
    const apkPath = await buildApk(releaseType, log);
    const uploadResult = await uploadFile(token, apkPath, 'APK', log);
    const appUrl = uploadResult.appMetaDoc.appUrl;
    finalResult.push({ for: 'APK', link: appUrl, icon: '🤖' });
  }

  if (buildType === 'ipa') {
    const ipaPath = await buildIpa(releaseType, log);
    const uploadResult = await uploadFile(token, ipaPath, 'IPA', log);
    const appUrl = uploadResult.appMetaDoc.appUrl;
    finalResult.push({ for: 'IPA', link: appUrl, icon: '🍎' });
    try {
      if (fs.existsSync(ipaPath)) fs.unlinkSync(ipaPath);
    } catch (_) {}
  }

  if (buildType === 'both') {
    const { getAndroidApkPath, getIosAppName } = require('./build');
    await buildApk(releaseType, log);
    console.log(info('Info: Uploading APK and Building IPA simultaneously... 🚀'));
    const apkPath = getAndroidApkPath(releaseType);
    const [uploadResult] = await Promise.all([
      uploadFile(token, apkPath, 'APK', log),
      buildIpa(releaseType, log),
    ]);
    finalResult.push({ for: 'APK', link: uploadResult.appMetaDoc.appUrl, icon: '🤖' });
    const ipaPath = path.join(process.cwd(), getIosAppName() + '.ipa');
    const uploadResult2 = await uploadFile(token, ipaPath, 'IPA', log);
    finalResult.push({ for: 'IPA', link: uploadResult2.appMetaDoc.appUrl, icon: '🍎' });
    try {
      if (fs.existsSync(ipaPath)) fs.unlinkSync(ipaPath);
    } catch (_) {}
  }

  console.log('');
  for (const r of finalResult) {
    console.log(info(`Info: Link for ${r.for}: ${chalk.green.underline(r.link)} ${r.icon}`));
  }
  console.log('\n');
  console.log(info(`Info: Like the package? Please give it a 👍 on npm: ${chalk.green.underline('https://www.npmjs.com/package/whitecodel_auto_link_react')}`));
}

const HELP = `
Whitecodel Auto Link (React Native & Expo)

Usage:
  whitecodel_auto_link_react              Interactive: build + upload (apk/ipa/both)
  whitecodel_auto_link_react login        Save your WhiteCodel token
  whitecodel_auto_link_react logout       Remove saved token
  whitecodel_auto_link_react only-upload  Upload an existing APK or IPA (prompt for path)
  whitecodel_auto_link_react u            Same as only-upload
  whitecodel_auto_link_react upload-from-url  Upload from a URL (prompt for URL)
  whitecodel_auto_link_react uf           Same as upload-from-url
  whitecodel_auto_link_react --help       Show this help

Get your token: https://tools.whitecodel.com/account
`;

async function run() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    console.log(HELP.trim());
    return;
  }

  process.stdout.write('\x1B[2J\x1B[0;0H');

  const argStr = args.join(' ').toLowerCase().trim();

  let token = getToken();

  if (!token && argStr !== 'login') {
    console.error(error(`Error: Please provide the token using: ${chalk.yellow('whitecodel_auto_link_react login')}`));
    console.log(info('Info: To obtain your WhiteCodel App Share token, visit https://tools.whitecodel.com/account'));
    process.exit(1);
  }

  switch (argStr) {
    case 'login': {
      const { token: entered } = await inquirer.prompt([
        { type: 'input', name: 'token', message: 'Enter your token:' },
      ]);
      if (entered && entered.trim()) {
        saveToken(entered.trim());
        console.log(info('Info: Token has been updated successfully'));
      } else {
        console.error(error('Error: Token cannot be empty'));
        process.exit(1);
      }
      return;
    }
    case 'logout':
      removeToken();
      console.log(info('Info: Token has been removed successfully'));
      return;

    case 'only-upload':
    case 'u': {
      const { filePath } = await inquirer.prompt([
        { type: 'input', name: 'filePath', message: 'Enter the file path:' },
      ]);
      const fp = formatPath(filePath);
      if (!fp) {
        console.error(error('Error: File path cannot be empty'));
        process.exit(1);
      }
      if (!fs.existsSync(fp)) {
        console.error(error(`Error: File does not exist at the provided path: ${fp}`));
        process.exit(1);
      }
      const ext = path.extname(fp).toLowerCase();
      const buildType = ext === '.apk' ? 'APK' : ext === '.ipa' ? 'IPA' : null;
      if (!buildType) {
        console.error(error('Error: Unsupported file type. Please provide an APK or IPA file.'));
        process.exit(1);
      }
      const uploadResult = await uploadFile(token, fp, buildType, log);
      const appUrl = uploadResult.appMetaDoc.appUrl;
      console.log(info(`Info: Link for ${buildType}: ${chalk.green.underline(appUrl)} ${buildType === 'APK' ? '🤖' : '🍎'}`));
      return;
    }

    case 'upload-from-url':
    case 'uf': {
      const { fileUrl } = await inquirer.prompt([
        { type: 'input', name: 'fileUrl', message: 'Enter the file URL:' },
      ]);
      if (!fileUrl || !fileUrl.trim()) {
        console.error(error('Error: File URL cannot be empty'));
        process.exit(1);
      }
      const uploadResult = await uploadFromUrl(token, fileUrl.trim(), log);
      const appUrl = uploadResult.appMetaDoc.appUrl;
      console.log(info(`Info: Link: ${chalk.green.underline(appUrl)}`));
      return;
    }
  }

  const { buildType } = await inquirer.prompt([
    {
      type: 'list',
      name: 'buildType',
      message: 'Select the build type',
      choices: ['apk', 'ipa', 'both'],
    },
  ]);

  const { releaseType } = await inquirer.prompt([
    {
      type: 'list',
      name: 'releaseType',
      message: 'Select the release type',
      choices: ['debug', 'release'],
    },
  ]);

  await startProcess(token, releaseType, buildType);
}

module.exports = { run, getToken, saveToken, removeToken, uploadFile, uploadFromUrl };
