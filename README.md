# FILMLAB · Film & Photo Studio

复古胶片风格的照片条拼版 + 图片编辑 Web App。纯前端、零依赖、无构建，所有图片处理都在浏览器本地完成，不上传任何数据。默认英文界面，可在顶部切换中文；照片条工作区与图片编辑器连续排列在同一页面。

## ✨ 功能

### 📸 照片条拼版（对标 PicaPica Photo Booth）
- 摄像头 / 本地相册 / 文件上传三种来源，支持拍摄前滤镜、实时预览、1 / 3 / 5 / 10 秒倒计时、闪光灯、镜像保存与日期印记
- 打开相机（Open camera）只进入已套用所选滤镜的实时预览，不自动拍；要按新增的「开始拍照」按钮才开始倒计时拍摄；旧圆形快门仍保留。取景页下方的横向滤镜条可以边看边换滤镜（不需要退出相机）
- 摄像头取景框随自定义比例变化，最高请求 4K 输入并输出最高约 2400–2560px 照片；逐张拍摄后会提示继续点击快门
- 本地相册使用浏览器 IndexedDB，只保存在当前设备的当前浏览器中，支持刷新保留、直接修图、送入照片条和删除
- 6 种预设布局 + 自定义布局：1–12 张照片、常用比例或任意 W:H、按数量和画幅自动拼接
- 7 款相纸配色；拍摄后可调整页边距、照片间距、圆角、页眉标题、底部署名及开关
- 手绘 / 表情 / 文字三类贴纸，可拖动缩放，一键下载 PNG

### 🎞️ 图片编辑（对标美图 / 复古相机 App）
- **12 款相纸边框**：拍立得（白/米黄/宽幅）、撕拉片、135 胶卷、120 胶片、暗房黑底、复古相纸、电影放映框等，支持边框粗细与底部文字自定义
- **24 款胶片滤镜**：富士（Superia / Velvia / Provia / Astia / Classic Chrome / Pro 400H / Natura / instax）、柯达（Gold / Portra / Ektar / Tri-X）、理光 GR 蓝调、徕卡黑白、青橙电影、港风、日系、森系、Lomo 等
- **滤镜可叠加**：多层叠加，每层独立调强度（0~100%）
- **14 项基础调节**：亮度、对比度、高光、阴影、饱和度、色温、色调、褪色、结构、锐化、柔焦、暗角、颗粒、闪光感，按光效 / 色彩 / 细节折叠分组
- 旋转 90° / 水平翻转 / 垂直翻转、按住对比原图
- 贴纸装饰（手绘 / 表情 / 文字 / 站主自制），支持直接拖拽移动、四角缩放、顶部旋转柄、半径/透明度/畸变微调，高清导出 PNG
- 中文 / 英文双语切换，默认英文

### 📱 Instagram 主题（Theme 02）
- 同一个 `index.html` 的图片编辑区里，用顶部的「THEME · 复古胶片 / Instagram」开关切换；默认是复古胶片，另一个是独立的 Instagram 编辑主题（不是相框里的模板）
- 4 款模板：贴文 1:1、贴文 4:5、快拍 9:16、Reels 9:16；1080 宽原生画布、实时 Canvas 重绘
- 可编辑：账号名、头像、文案、点赞、评论、日期、音乐名、红心、轮播点、深色贴文卡；支持选择/拖拽换图、删除图片、重置
- 导出 PNG：ig-post-1x1.png / ig-post-4x5.png / ig-story-9x16.png / ig-reels-9x16.png；示例照片与头像用 data URL 内嵌，file:// 下也不会污染 canvas
- 新增文件：`css/instagram.css`、`js/instagram.js`、`js/instagram-assets.js`；URL 可用 `?theme=instagram#view-editor` 直达 Instagram 主题

## 🚀 运行

无需安装，直接双击 `index.html` 即可使用（摄像头拍摄建议通过 http(s) 访问，如 Vercel 部署地址）。

## 🗂 目录结构

```
filmlab/
├── index.html          # 页面骨架（照片条与图片编辑连续工作区，含复古/Instagram 主题开关）
├── assets/
│   ├── filmlab-mark.png        # 品牌图标
│   ├── pattern-horizontal.png  # 横向纹理背景
│   ├── pattern-grid.png        # 方格纹理背景
│   └── pattern-vertical.png    # 竖向纹理背景
├── css/
│   ├── style.css            # 基础/复古主题样式
│   ├── editor-enhance.css   # 编辑器增强
│   └── instagram.css         # Instagram 主题样式与主题开关
├── js/
│   ├── data.js         # 常量：布局/相纸/滤镜预设/边框预设/贴纸
│   ├── util.js         # 通用工具：toast/弹窗/裁剪/手绘贴纸绘制
│   ├── i18n.js         # 中英文界面与动态名称翻译
│   ├── library.js      # 设备本地 IndexedDB 相册库
│   ├── booth.js        # 照片条拼版模块
│   ├── editor.js       # 复古主题图片编辑模块（滤镜叠加/调节/相纸/贴纸）
│   ├── instagram.js    # Instagram 主题渲染与编辑
│   ├── instagram-assets.js # Instagram 示例照片/默认头像 data URL
│   └── main.js         # 入口：导航与事件分发
└── README.md
```

## 🔧 技术说明

- 滤镜实现：CSS filter 参数化（brightness/contrast/saturate/sepia/hue-rotate/grayscale/blur）+ 叠色混合层（soft-light/overlay/screen），预览与导出共用同一渲染管线，所见即所得
- 导出：Canvas 离屏渲染，PNG 下载；导入图片长边自动压缩到 4096px
- 隐私：无后端、无上传、无埋点


## 截图

![FILMLAB Photo Strip 与图片编辑器](docs/screenshot.png)

## License

个人项目，代码与图片版权归项目作者所有；未附加开源许可。
