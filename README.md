# 风境 · Wilds V0.9.3

[正式站](https://wystc1397.github.io/wilds/) · [构建与部署](https://github.com/wystc1397/wilds/actions/workflows/pages.yml)

横屏游玩的单人 3D 动作冒险游戏。需要支持 WebGL 2 的浏览器。首次触控后启用音效。

![风起高地](screenshots/v09/start.jpg)

## 岚 · 流沙旅人

沿用 [04 号服装和 F 低马尾](docs/Lan-04F.png)，采用 [B 版五官](docs/Lan-faces.png)。下图是游戏模型的近景。角色在探索时会微笑、眨眼，跑动、瞄准、受伤和体力不足时会改变表情。

![岚的面部](screenshots/v09/face.png)

## 移动和探索

左侧摇杆控制方向和速度，右侧空白处滑动转向。推动摇杆并按住向上的双箭头可冲刺，消耗体力。跑动时木盾和树枝棍自动收起，攻击或格挡时立即取出。

![跑动正面、侧面与背面](screenshots/v09/run.png)

跳起后再跳展开风翼，第三次跳跃收翼。迎坡攀岩，攀爬时闪避可松手。靠近宝箱和风果后按加号拾取。背包里的风果可恢复生命。点击小地图查看巨兽位置。

## 战斗

- 左上角进入湖畔对练。轻点攻击使出三段连击，按住追加旋击。按住木盾格挡，水平双箭头闪避。
- 点武器切换按钮进入长弓模式。轻点攻击快射，按住攻击并拖动瞄准，松开发射。蓄力 0.8 秒后满弓，基础伤害翻倍。闪避可取消拉弓。
- 按住拉弓时能边走边瞄准。快速移动会放下弓，再次按住攻击举弓。准星变青表示目标进入瞄准范围。暂停菜单可切换标准、轻度或关闭辅助瞄准。
- 巨兽破甲后近身跳跃，爬上背部攻击晶核。低血量阶段可利用上升气流。
- 键盘使用 WASD 移动、R 冲刺、空格跳跃、J 攻击、K 格挡、Shift 闪避、Q 切换武器、E 拾取、B 背包、M 地图、Esc 暂停。

![长弓瞄准](screenshots/v09/aim.jpg)

## 存档

同一浏览器和站点下依次读取 windRealm-v050、windRealm-v042、windRealm-v03，采用第一份可识别的存档，不合并不同进度。迁移写入新键，保留两个旧键。不同设备、域名、端口和私密浏览窗口之间不自动同步。

## 本地运行

使用 Node.js 22.12+，执行 npm ci、npm run check、npm run build、npm run play。使用终端显示的 Network 地址从同一局域网访问，默认端口 4195。开发热更新使用 npm run dev。

首次测试执行 npx playwright install webkit。正式构建服务运行时，在另一终端执行以下命令。可通过 WILD_URL 环境变量指定目标服务。

- npm test 验证探索、战斗、攀爬、滑翔、存档和巨兽。
- npm run trial 验证近战连击、蓄力、画质与存档隔离。
- node scripts/release.cjs 验证存档优先级、快射、满弓、取消和瞄准设置。
- node scripts/seams.cjs 独立检查 320 帧骨骼中心线有无漏空。检测不覆盖轮廓或布料穿插。

## Blender 角色工作流

安装 Blender 后在仓库根目录运行以下命令。macOS 默认使用应用程序目录下的 Blender，其他位置可用环境变量 `BLENDER_BIN` 指定可执行文件。脚本使用 Blender 内置 Python。

- `npm run blender:check` 将 Knight 骨架导入 Blender，在临时目录导出无材质 GLB，再用 Three.js 播放动画并检查骨骼旋转。此检查不验证贴图。
- `npm run blender:export -- ~/Desktop/Lan.blend ~/Desktop/Lan.glb` 导出场景，包含材质、蒙皮与动画，排除相机和灯光。请使用已存在的输出目录和新文件名。导出不会自动替换游戏角色。

### 重建 V0.9.0 模型

在仓库根目录运行 `blender -b --factory-startup --python-exit-code 1 -P scripts/lan_assets.py`。使用 Blender 5.3.0 验证。命令会重新生成 `art.local/Lan090-generated.blend` 和 `public/rig/Lan090.glb`，手工修改前请另存工程。常规游戏构建直接使用已导出的 GLB。

Traveller 和 Coat 在 Blender 中按骨架绑定，运行时按骨名复用动画。Visage 的 UV 用于游戏内表情，Locks 和 Ponytail 分别绑定头骨和马尾摆动节点，Branch 和 Buckler 复用武器挂点。Windfruit 和 Coffer 由所有拾取点共享。编辑时请保留名称、原点和顶点颜色。

## 技术与发布

Three.js 渲染。lan.ts 和 lanFace.ts 装配 Blender 网格并生成表情，limbs.ts 和 tunic.ts 在运行时连接蒙皮与材质，motion.ts 控制摆臂和双手瞄准，archery.ts 生成弓箭与弹道。角色复用 KayKit 骨架和动作。详见[素材与授权](public/CREDITS.txt)。

在 main 开发。推送至 main 后 GitHub Actions 执行检查、构建和打包，同步 dist 到 gh-pages 根目录并核对首页资源。旧地址 /wilds/preview/v0.4.2/ 跳转到 /wilds/。

## V0.6.0 · 风塔
点击地图下方的风塔名称追踪，在紫色塔门下按 ＋ 或 E 点亮，再按一次升空。已点亮的风塔变为青色，可在安全地面从地图传送。进度沿用原存档。

## V0.7.0 · 旅人工坊
打开行囊进入工坊。两颗风果可熬成果酱，使用后回满生命和体力。宝箱和野外敌人提供星矿，木盾和长弓可各强化两次，分别降低格挡消耗和提升箭伤。受击前 0.2 秒按下格挡，成功后两秒内首次近战命中造成双倍伤害。

## V0.8.0 · 逐风

游戏内一天为 12 分钟，暂停时停止计时。凌晨和下午有短时阵雨。安全地面上可从暂停菜单休息到清晨或夜晚，休息会恢复体力。

![夜色](screenshots/v080/night.jpg)
![山间阵雨](screenshots/v080/rain.jpg)

打开地图，追踪并点亮风起塔，再从地图选择「逐风挑战」起飞。角色自动向北滑翔，轻推摇杆左右调整，或按 A、D 转向。金色为下一环，青色为后续环。20 秒内穿过七环即可完成，漏环或收翼结束挑战。首次完成获得 3 星矿，个人最佳用时随存档保存。

![风塔地图](screenshots/v080/map.jpg)
![逐风赛道](screenshots/v080/race.jpg)

运行构建服务后，执行 `WILD_URL=http://127.0.0.1:4195/ node scripts/journey.cjs`，通过独立的 WebKit 浏览器上下文验证三座风塔、工坊、天气切换、滑翔挑战和纪录保存。

## V0.9.0 · 流沙旅人

![角色正侧背](screenshots/v09/idle.png)

全身使用 Blender 网格，保留 KayKit 授权基础动作。脸部表情结合实时绘制和两组形态键。工程预览用的脸部和服装纹理由游戏内画布导出至 docs/lan。

## V0.9.1 · 动作与命中

方向闪避根据移动输入与角色朝向选择前后左右。脚底贴坡、起停倾斜、攀爬时屈膝、飞行侧倾和挥击转体叠加在原动作上。授权动作库包含 40 段，部分供后续交互使用。执行 `node scripts/poses.cjs` 渲染动作检查图。

![动作库抽帧](screenshots/v09/poses.png)

## V0.9.2 · 镜湖远景

镜湖畔增加残破石拱和林带，山壁着色结合岩层、坡度、植被与海拔。水面加入波纹、阵雨扰动和霞光，草地使用阵风，空中光点随昼夜变化。

## V0.9.3 · 移动端画质与测试

岚的身体、服装、头部和发饰共 21,520 个三角面，加树枝棍与小木盾为 28,160。计数来自网格索引，不含描边、影子、弓箭和风翼的额外绘制。角色与道具使用 EXT_meshopt_compression。地形优先使用带 11 级 mipmap 的 KTX2，解码失败时退回 JPG。macOS 上可在安装 Blender 5.3 的环境里执行 `blender -b --factory-startup --python-exit-code 1 -P scripts/terrain_ktx.py` 重建地表贴图。

画质选项保存在当前浏览器。连续低帧时会降低内部分辨率，并按档位调整地形 LOD、阴影、草叶密度和装饰物可见距离。分区控制绘制范围，场景仍在启动时生成。暂停菜单显示实际贴图模式及帧率。

![高地正面](screenshots/v09/front.jpg)
![湖畔挥击](screenshots/v09/contact.jpg)

运行 `npm run play` 后另开终端执行 `WILD_URL=http://127.0.0.1:4195/ node scripts/mobile.cjs`。该脚本在 WebKit 移动视口短时转镜采样，验证三档画质、贴图回退和设置持久化。本机样本不能代表 iPhone 实机的持续帧率。真机验收需覆盖低电量模式、前后台恢复、连续游玩半小时后的发热与帧率。骨骼中心线检查通过也不能排除所有姿势下的穿插。
