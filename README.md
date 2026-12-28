# 风境 · Wilds V0.5.0

[正式站](https://wystc1397.github.io/wilds/) · [构建与部署](https://github.com/wystc1397/wilds/actions/workflows/pages.yml)

横屏游玩的单人 3D 动作冒险游戏。需要支持 WebGL 2 的浏览器。首次触控后启用音效。

![风起高地](screenshots/v050/start.jpg)

## 岚 · 流沙旅人

沿用 [04 号服装和 F 低马尾](docs/Lan-04F.png)，采用 [B 版五官](docs/Lan-faces.png)。下图是游戏模型的近景。角色在探索时会微笑、眨眼，跑动、瞄准、受伤和体力不足时会改变表情。

![岚的面部](screenshots/v050/face.png)

## 移动和探索

左侧摇杆控制方向和速度，右侧空白处滑动转向。推动摇杆并按住向上的双箭头可冲刺，消耗体力。跑动时木盾和树枝棍自动收起，攻击或格挡时立即取出。

![跑动正面与侧面](screenshots/v050/run.png)

跳起后再跳展开风翼，第三次跳跃收翼。迎坡攀岩，攀爬时闪避可松手。靠近宝箱和风果后按加号拾取。背包里的风果可恢复生命。点击小地图查看巨兽位置。

## 战斗

- 左上角进入湖畔对练。轻点攻击使出三段连击，按住追加旋击。按住木盾格挡，水平双箭头闪避。
- 点武器切换按钮进入长弓模式。轻点攻击快射，按住攻击并拖动瞄准，松开发射。蓄力 0.8 秒后满弓，基础伤害翻倍。闪避可取消拉弓。
- 按住拉弓时能边走边瞄准。快速移动会放下弓，再次按住攻击举弓。准星变青表示目标进入瞄准范围。暂停菜单可切换标准、轻度或关闭辅助瞄准。
- 巨兽破甲后近身跳跃，爬上背部攻击晶核。低血量阶段可利用上升气流。
- 键盘使用 WASD 移动、R 冲刺、空格跳跃、J 攻击、K 格挡、Shift 闪避、Q 切换武器、E 拾取、B 背包、M 地图、Esc 暂停。

![长弓瞄准](screenshots/v050/aim.jpg)

## 存档

同一浏览器和站点下依次读取 windRealm-v050、windRealm-v042、windRealm-v03，采用第一份可识别的存档，不合并不同进度。迁移写入新键，保留两个旧键。不同设备、域名、端口和私密浏览窗口之间不自动同步。

## 本地运行

使用 Node.js 22.12+，执行 npm ci、npm run check、npm run build、npm run play。使用终端显示的 Network 地址从同一局域网访问，默认端口 4195。开发热更新使用 npm run dev。

首次测试执行 npx playwright install webkit。正式构建服务运行时，在另一终端执行以下命令。可通过 WILD_URL 环境变量指定目标服务。

- npm test 验证探索、战斗、攀爬、滑翔、存档和巨兽。
- npm run trial 验证近战连击、蓄力、画质与存档隔离。
- node scripts/release.cjs 验证存档优先级、快射、满弓、取消和瞄准设置。
- node scripts/seams.cjs 独立检查 320 帧骨骼中心线有无漏空。检测不覆盖轮廓或布料穿插。

## 技术与发布

Three.js 渲染。lan.ts、lanFace.ts、limbs.ts 和 tunic.ts 在运行时创建角色与蒙皮，motion.ts 控制摆臂和双手瞄准，archery.ts 生成弓箭与弹道。角色复用 KayKit 骨架和动作。详见[素材与授权](public/CREDITS.txt)。

在 main 开发。推送至 main 后 GitHub Actions 执行检查、构建和打包，同步 dist 到 gh-pages 根目录并核对首页资源。旧地址 /wilds/preview/v0.4.2/ 跳转到 /wilds/。
