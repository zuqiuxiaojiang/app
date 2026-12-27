# 生产消耗报表Pro（Android APK）

纯原生 WebView 壳 + 本地网页，无需 npm、无需 Capacitor、无需任何外网依赖。

## 目录
- `android/`  Android Gradle 工程（打开即构建）
- `www/`      网页源码；修改后同步：`cp -r www/* android/app/src/main/assets/www/`
- `.github/workflows/build-apk.yml`  自动构建 APK

## 上传 GitHub 后
推送到 main/master 即自动构建；在 Actions 运行中下载 Artifacts → 生产消耗报表Pro-APK。
注意：文件必须在仓库根目录，不能多套一层文件夹。
