# 岚 · 主角展示样板

在项目根目录执行 `npm run studio:build`，然后执行 `npm run studio`。打开 http://localhost:4199/studio.html 。手机与 Mac 连接同一局域网后，可使用终端显示的 Network 地址加上 /studio.html 。

- 拖动旋转，滚轮或双指缩放。暂停后仍可换镜头和光照。复位恢复晴昼待机。
- `npm run studio:qa` 在预览运行时用 WebKit 截取全身、面部、衣装、动作和手机视口，输出到 screenshots/studio。视口模拟不能代替真机测试。
- `npm run studio:templates` 生成底色 PNG 和 OpenRaster 分层模板。保留已有的 ORA 文件，重新生成底色 PNG。
- `npm run studio:paint` 在 macOS 中打开 Krita。精绘图层可以另存为 KRA 工作稿。当前网页的表情和衣装由 lanFace.ts 和 tunic.ts 动态绘制，修改 ORA 不会自动刷新网页。
- `npm run studio:model` 通过 Blender 重新生成 studio/Lan.glb 和 art.local/Lan-Studio.blend。手工编辑前另存副本，以免重新生成时覆盖。Blender 工程优先内嵌 art.local/Lan-smile.png 和 art.local/Lan-coat.png，缺少时使用旧版底色。

角色使用原创几何、程序绘制的纹理及 KayKit Adventurers 的骨骼和动作，授权见 public/rig/LICENSE.txt。高地是静态生成背景，角色和光照效果实时渲染。射箭、挥击只作动作展示。此页面独立于游戏入口。
