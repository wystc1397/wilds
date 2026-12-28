# 风境 · Wilds 0.4.2 预览

[在 Safari 中试玩 V0.4.2](https://wystc1397.github.io/wilds/preview/v0.4.2/) · [V0.3 正式版](https://wystc1397.github.io/wilds/) · [预览分支](https://github.com/wystc1397/wilds/tree/preview/v0.4.2)

![高地](screenshots/v042/start.jpg)

## 岚 · 流沙旅人

主角采用 [04F 造型设定](docs/Lan-04F.png)。lan.ts 保留原骨架与动作。tunic.ts 通过连续蒙皮连接胸腰、髋部和衣摆，lanFace.ts 在脸部曲面上绘制五官和眨眼表情。低马尾和金黄围巾随移动与攻击摆动。右侧拖动镜头可以查看正面。

![模型近景](screenshots/v042/face.png)

![主角正面](screenshots/v042/front.jpg)

## 湖畔对练

横屏打开游戏，点左上角 **对练**。进入湖边后连点右下角树枝棍，依次使出横扫、斜击和重劈。按住攻击会在起手后追加耗费 22 点体力的旋击。挥空也会消耗动作时间。对手被击败后约 4 秒重新出现，点击 **重试** 可以立即重置对练。暂停菜单可返回高地并切换画质、音效。

![湖畔对练](screenshots/v042/trial.jpg)

- 左侧摇杆移动，右侧拖动转向。双箭头闪避，按住盾牌格挡，弓棍图标切换武器。
- 向前跑动时可以突刺。跳跃后再跳展开风翼，空中攻击向下劈砍。迎坡移动攀岩，体力耗尽会滑落。
- 靠近宝箱、风果后按加号拾取。右上角地图查看巨兽位置。击破岩甲后近身跳跃，攀上背部攻击晶核。
- 电脑用 WASD 移动，鼠标拖动旋转，空格跳跃或展翼，J 攻击，K 格挡，Shift 闪避，Q 切换武器，E 拾取，B 背包，M 地图，Esc 暂停。

## 技术与范围

Three.js / WebGL 2。角色使用骨骼动画与动作混合，棍身在有效攻击窗口内按两个连续姿态扫掠，单次出招对每个目标至多结算一次。敌人使用简化受击体，命中触发短暂停顿、方向击退、挥击轨迹、粒子、镜头反馈和 Web Audio 合成音效。角色第一次交互后才会开启声音。

地形混合草地、泥土与岩石贴图，近景使用风场草丛与动态投影。树冠采用分层朝向镜头的叶片，水面用地形高度近似反射。预览重点是高地、湖畔与近战。巨兽、普通怪物和攀岩滑翔姿态还保留简化实现。帧率和动态分辨率在暂停菜单显示，建议在目标手机上连续探索和战斗后再选择画质。

[素材清单与授权](public/CREDITS.txt)。角色处理工具可用 python3 scripts/rig.py Knight.glb Rogue_Hooded.glb 从清单中的原始文件重新生成。构建使用仓库内已处理的资源，无需再次下载。

## 本地运行和验证

使用 Node.js 22.12+。执行 npm ci、npm run check、npm run build、npm run play。使用终端显示的 Network 地址从同一局域网访问，默认端口 4174。开发热更新可用 npm run dev。

首次测试先执行 npx playwright install webkit。预览服务器运行时，在另一终端执行 npm run trial 检查挥棍前摇、三连击、蓄力、画质和存档隔离。执行 npm test 检查探索、受伤、拾取、巨兽和存档。测试使用独立浏览器上下文。运行 node scripts/seams.cjs 可独立检查 320 帧姿态下躯干、颈部和手腕中心线有无漏空。该检测不覆盖外轮廓和衣物穿插。

## 分支与发布

推送 preview/v0.4.2 会运行类型检查、构建并打包 preview-dist，然后只同步 gh-pages 的 preview/v0.4.2 子目录。main 维护 V0.3，正式发布跳过 preview 目录。两个版本分别读写 localStorage 的 windRealm-v042 与 windRealm-v03，进度互不覆盖。
