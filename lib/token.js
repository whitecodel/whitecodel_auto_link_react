const fs = require('fs');
const path = require('path');
const os = require('os');

const TOKEN_FILENAME = '.whitecodel-app-share-token.txt';

function getTokenPath() {
  const username = process.env.USER || process.env.USERNAME || 'default';
  const home = os.homedir();
  return path.join(home, TOKEN_FILENAME);
}

function getToken() {
  const tokenPath = getTokenPath();
  try {
    if (fs.existsSync(tokenPath)) {
      return fs.readFileSync(tokenPath, 'utf8').trim();
    }
  } catch (_) {}
  return null;
}

function saveToken(token) {
  const tokenPath = getTokenPath();
  fs.mkdirSync(path.dirname(tokenPath), { recursive: true });
  fs.writeFileSync(tokenPath, token.trim(), 'utf8');
}

function removeToken() {
  const tokenPath = getTokenPath();
  if (fs.existsSync(tokenPath)) {
    fs.unlinkSync(tokenPath);
  }
}

module.exports = {
  getTokenPath,
  getToken,
  saveToken,
  removeToken,
};
