const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const UPLOAD_FILE_URL = 'https://tools.whitecodel.com/app-share/uploadFile';
const UPLOAD_FROM_URL = 'https://tools.whitecodel.com/app-share/uploadFromUrl';

/**
 * Upload a local file (APK or IPA) to WhiteCodel App Share
 * @param {string} token - WhiteCodel token
 * @param {string} filePath - Absolute path to APK or IPA
 * @param {string} buildType - 'APK' or 'IPA'
 * @param {object} log - chalk-style logger
 * @returns {Promise<{ appMetaDoc: { appUrl: string } }>}
 */
async function uploadFile(token, filePath, buildType, log = { info: console.log, error: console.error }) {
  const form = new FormData();
  form.append('token', token);
  form.append('file', fs.createReadStream(filePath), {
    filename: path.basename(filePath),
  });

  const response = await axios.post(UPLOAD_FILE_URL, form, {
    headers: {
      ...form.getHeaders(),
      'token': token,
    },
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    onUploadProgress: (progressEvent) => {
      const total = progressEvent.total || 1;
      const sent = progressEvent.loaded;
      const pct = Math.min(100, ((sent / total) * 100).toFixed(1));
      const totalK = (total / 1024).toFixed(0);
      const sentK = (sent / 1024).toFixed(0);
      process.stdout.write(`\rUploading ${buildType}... \x1B[90mSent: ${sentK} KB / ${totalK} KB (${pct}%)\x1B[0m\r`);
    },
  });

  process.stdout.write(`\rUploading ${buildType}... \x1B[90m Done\x1B[0m\n`);
  if (response.status !== 200) {
    throw new Error(`Failed to upload ${buildType} to WhiteCodel App Share`);
  }
  return response.data;
}

/**
 * Upload from a remote URL to WhiteCodel App Share
 * @param {string} token - WhiteCodel token
 * @param {string} fileUrl - URL of the APK or IPA file
 * @param {object} log - chalk-style logger
 * @returns {Promise<{ appMetaDoc: { appUrl: string } }>}
 */
async function uploadFromUrl(token, fileUrl, log = { info: console.log, error: console.error }) {
  const response = await axios.post(
    UPLOAD_FROM_URL,
    { fileUrl: fileUrl.trim() },
    {
      headers: {
        'Content-Type': 'application/json',
        'token': token,
      },
    }
  );
  if (response.status !== 200) {
    throw new Error('Failed to upload from URL to WhiteCodel App Share');
  }
  return response.data;
}

module.exports = {
  uploadFile,
  uploadFromUrl,
};
