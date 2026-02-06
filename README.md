# Whitecodel Auto Link (React Native & Expo)

## Overview

This CLI automates building and uploading **React Native** and **Expo** APK and IPA files to [WhiteCodel App Share](https://tools.whitecodel.com/account).

Same usage as the [Flutter version](https://pub.dev/packages/whitecodel_auto_link): login, logout, build + upload, or upload-only (file path or URL).

Supports **React Native** and **Expo** projects. For Expo, `android`/`ios` folders are created via prebuild when needed.

## Prerequisites

- **Node.js** 16+
- **WhiteCodel App Share Token** from [https://tools.whitecodel.com/account](https://tools.whitecodel.com/account)
- **Android**: Android SDK (for APK builds)
- **iOS**: macOS, Xcode (for IPA builds)

## Installation

**Global (recommended):**

```bash
npm install -g whitecodel_auto_link_react
```

**Or use with npx (no install):**

```bash
npx whitecodel_auto_link_react
```

## Usage

### Login (save your token)

```bash
whitecodel_auto_link_react login
```

### Logout (remove token)

```bash
whitecodel_auto_link_react logout
```

### Build + upload (interactive)

From your React Native or Expo project root:

```bash
whitecodel_auto_link_react
```

You’ll choose:

- Build type: **apk** | **ipa** | **both**
- Release type: **debug** | **release**

Then the CLI builds and uploads to WhiteCodel and prints the share links.

### Upload existing file only

```bash
whitecodel_auto_link_react only-upload
```

or shorthand:

```bash
whitecodel_auto_link_react u
```

You’ll be prompted for the path to an APK or IPA file.

### Upload from URL

```bash
whitecodel_auto_link_react upload-from-url
```

or shorthand:

```bash
whitecodel_auto_link_react uf
```

You’ll be prompted for the URL of the APK or IPA file.

## Project support

| Project type   | APK build              | IPA build                    |
|----------------|------------------------|------------------------------|
| React Native   | `android/` + Gradle     | `ios/` + Xcode (macOS only)  |
| Expo           | Prebuild + Gradle      | Prebuild + Xcode (macOS only)|

- **Expo**: If `android`/`ios` are missing, the CLI runs `expo prebuild` before building.
- **iOS**: IPA build and packaging require macOS and Xcode.

## Publish on npm

1. Create an npm account at [npmjs.com](https://www.npmjs.com/).
2. From the package root:

   ```bash
   npm login
   npm publish
   ```

To reserve the name first (optional):

```bash
npm publish --dry-run
```

## Author

- [Bhawani Shankar](https://www.linkedin.com/in/bhawani-shankar-mahawar-601777170/)

## License

MIT — see [LICENSE](LICENSE).
