# 生产消耗报表 Pro

## 构建 APK
本地：
    cd android
    ./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
产物：android/app/build/outputs/apk/debug/app-debug.apk

云端：推送到 GitHub 后，.github/workflows/build-apk.yml 自动构建，
在 Actions 页下载 app-debug-apk 工件。

## 目录
    www/                 网页源码（权威源，改动这里）
    android/             Android 工程
    android/app/src/main/assets/www/   与 www/ 保持一致（构建时打包进 APK）
    VERSION.txt          版本号
