# 把灰模部署到自己的网址

[English](#english) · [手机实测操作](../README.zh-CN.md#用手机实测网站) · [安全边界](../SECURITY.md) · [实测数据](BENCHMARKS.md)

手机负责发起任务和查看结果。运行灰模的电脑或服务器负责打开被测网页、记录步骤、生成截图并保存报告。默认规则引擎在本地工作。启动、登录和测试均无需 ChatGPT、GitHub 或模型密钥。

| 使用场景                       | 建议入口                                                  | 使用条件                                           |
| ------------------------------ | --------------------------------------------------------- | -------------------------------------------------- |
| 直接用自己的电脑测试           | [电脑运行包](#电脑直接运行)                               | 电脑装有 Chrome、Edge 或 Chromium                  |
| 手机随时打开、保存历史         | [独立 HTTPS 站点](#配置自己的网址)                        | 自有服务器、域名、Docker Compose 和 OpenSSL        |
| 手头没有服务器，先体验手机登录 | [托管平台](#使用托管平台)                                 | 需要平台账号。试用配置的文件可能在休眠或重启时消失 |
| 只看星图和演示                 | [浏览器演示](https://lixiaonan354-lang.github.io/hamomo/) | 只有合成案例，填写的网址不会被访问                 |

![独立站的手机登录、实测启动台与关系星图](images/site-tour.webp)

首次启动后，点「进入星图」或给自己的站点地址加上 `/#sky`。例如，电脑运行包的[星图入口](http://127.0.0.1:4100/#sky)在本机打开。手机请打开你部署的 HTTPS 地址并登录。星图不占用实测名额，拖动、缩放、彩蛋和查找市民均在浏览器里完成。

## 电脑直接运行

在电脑浏览器打开[最新下载页](https://github.com/lixiaonan354-lang/hamomo/releases/latest)，无需登录 ChatGPT 或 GitHub。按系统下载一个运行包即可。下表列出可构建的系统，本次提供的文件以发布页为准。GitHub 自动提供的 `Source code` 需要另行构建。

运行包内置 Node.js 和完整前后端。核对随包发布的 SHA-256 后，请先将整个文件夹解压到本地磁盘，再启动程序。保留启动窗口，使用本机浏览器执行任务。

| 系统            | 压缩包                   | 解压后启动                    |
| --------------- | ------------------------ | ----------------------------- |
| Windows 64 位   | `Hamomo-Windows-x64.zip` | 双击 `Hamomo.cmd`             |
| Mac，M 系列芯片 | `Hamomo-Mac-Apple.zip`   | 打开 `Hamomo.command`         |
| Mac，Intel 芯片 | `Hamomo-Mac-Intel.zip`   | 打开 `Hamomo.command`         |
| Linux x86-64    | `Hamomo-Linux-x64.zip`   | 在解压目录运行 `sh hamomo.sh` |

浏览器会打开 [127.0.0.1:4100](http://127.0.0.1:4100/)。保持启动窗口打开，按 `Ctrl+C` 停止。测试记录默认保存在当前用户主目录的 `.hamomo`。更新前请停止旧版本并备份该目录。若浏览器安装在自定义路径，可把 `HAMOMO_CHROMIUM` 设为可执行文件的完整路径。运行包没有经过系统应用商店签名。如设备无法验证来源，建议核对校验和并按文末步骤自行构建。

这个地址只指向当前设备。直接在手机输入它会访问手机本身。请保留回环限制，勿把 4100 端口映射到公网。

## 配置自己的网址

以下步骤适用于一台你有管理权限的 Linux 服务器，支持从完整源码 ZIP 开始。构建时需要能下载容器镜像、Debian 软件包和 npm 依赖。正式使用时，站点直接提供网页、字体、图片、二维码、API 和实时事件。

1. 将独立子域名的 A 记录指向服务器，若有 AAAA 记录，检查 IPv6 也能到达。为 Caddy 放行 TCP 80、443，确保没有其他程序占用。建议从 2 GB 内存起步，大页面需要更多资源。
2. 安装 Docker Engine、Compose v2 插件和 OpenSSL。将[完整源码](https://github.com/lixiaonan354-lang/hamomo/archive/refs/heads/main.zip)解压到服务器，进入包含 `site.sh` 的目录。
3. 把下面的示例域名替换为自己的域名，只输入小写域名，不加路径和端口。

```sh
sh site.sh qa.example.com
```

启动脚本会生成独立的随机站主密码。请在服务器私下查看 `.env.site` 的 `HAMOMO_OWNER_PASSWORD` 并存入密码管理器。不要发给其他人、粘贴到聊天或上传到仓库。该文件默认只有当前用户可读。Caddy 在域名生效后自动申请并续期证书。应用容器以普通用户运行，只有 Caddy 对外发布端口。

**核对公网入口。** 脚本自检的是容器内部。等证书生效后，用未登录的设备打开自己的网址，应看到密码输入框。还可以在其他联网设备执行下面两条命令，将域名改为实际域名。第一条应返回 `OK`，第二条应返回 `401`。如果看到证书错误或未登录也能读取历史，请立即停止服务，检查域名和代理。

```sh
curl -fsS https://qa.example.com/healthz
curl -sS -o /dev/null -w '%{http_code}\n' https://qa.example.com/api/missions
```

![电脑端独立站登录页](images/site-desktop.webp)

**手机使用。** 登录后在电脑打开「设置 → 手机访问」，用手机相机扫码，或直接用手机浏览器打开站点网址。二维码仅包含首页地址。手机仍要单独登录。iPhone 可用 Safari 的分享菜单添加到主屏幕，Android 可用 Chrome 的浏览器菜单添加快捷方式。登录后确认显示「完整版 · 实测服务已连接」，再按[手机测试步骤](../README.zh-CN.md#用手机实测网站)操作。

**访问控制。** 站点只供一位站主使用，最多保留 8 个登录会话，每个最长 12 小时。同一浏览器的标签页共享登录状态。退出后会结束该会话的实时连接。恢复备份或重启应用后需要重新登录。改密码时，用密码管理器生成新的随机十六进制值，例如 48 位，修改服务器 `.env.site` 后执行 `sh site.sh start`。

### 维护与迁移

| 命令                | 用途                                                   |
| ------------------- | ------------------------------------------------------ |
| `sh site.sh status` | 查看应用和 Caddy 容器状态                              |
| `sh site.sh check`  | 检查健康状态、登录页和匿名任务访问限制                 |
| `sh site.sh backup` | 在线备份到 `site-backups/`，校验 SQLite 完整性和数据表 |
| `sh site.sh stop`   | 停止服务并保留数据卷                                   |
| `sh site.sh start`  | 使用现有设置重新构建并启动                             |

**更新。** 先备份，把源码替换成可信的新版本，保留私有的 `.env.site` 和数据卷，再运行 `sh site.sh start`。备份和卷包含历史、截图及性格设定，请保存在有权限控制的加密存储中。应用本身没有为 SQLite 文件单独加密。禁止在需要保留数据时删除卷。

**迁移到新服务器。** 把经校验的备份和新版本源码复制到新主机，把备份放在源码目录外。先准备新配置，再恢复，最后启动。使用自己的域名和备份路径。

```sh
sh site.sh init qa.example.com
sh site.sh restore /private-backups/hamomo-example.sqlite
sh site.sh start
```

恢复只接受可信的完整备份，目标必须为空。脚本遇到运行中的实例、已有数据库、残留事务日志或无效文件时会停止。旧服务器和备份请保留到新站点的任务、截图和性格设置都核对完成。新主机生成的密码也需要单独保存。

## 使用托管平台

[在 Render 打开部署向导](https://render.com/deploy?repo=https://github.com/lixiaonan354-lang/hamomo) 会让平台从公开仓库导入配置。此链接用于新建服务。完成部署后，应使用平台分配给你的 HTTPS 网址。选择免费套餐前请核对平台显示的费用、可用地区和内存限制。

- [Render 模板](../render.yaml) 设置单个 Docker 服务、`/healthz`、省内存模式、临时存储提示以及手动更新。根据提示在平台的秘密变量中设置专用 `HAMOMO_OWNER_PASSWORD`。应用读取 `RENDER_EXTERNAL_URL`。免费实例可能休眠、冷启动或因内存不足中断，完成重要任务后及时导出报告。
- [Railway 模板](../railway.json) 指定 Docker 构建和单实例健康检查。请先生成公开域名，设置 `HAMOMO_STANDALONE=1` 和站主密码，再启动。应用会读取 `RAILWAY_PUBLIC_DOMAIN`。若未挂载数据卷，界面会提醒临时存储。平台可能收费。
- 自定义域名时，明确设置 `HAMOMO_PUBLIC_ORIGIN=https://qa.example.com`，替换为你的 HTTPS 地址。只允许一个完整来源。代理必须保留 Host 和 Origin，透传 SSE，不缓存报告或截图。应用监听平台提供的 `PORT`，默认 4100。
- 长期使用时，把持久卷挂载到 `/data`，确认容器用户 UID 1000 可读写。只运行一个应用实例。Docker 镜像不需要额外安装浏览器。使用临时磁盘时设置 `HAMOMO_TEMPORARY_STORAGE=1`。低内存时设置 `HAMOMO_LOW_MEMORY=1` 会让本地浏览器角色顺序执行。公网访问始终限速且单路执行。
- 登录密码长度为 16–256 个字符，首尾不要留空格。未配置密码或准确的 HTTPS 来源时，独立模式会拒绝启动。`HAMOMO_PUBLIC_ORIGIN` 单独使用只配置来源白名单。启用内置登录时请同时设置 `HAMOMO_STANDALONE=1` 和站主密码。

### 遇到问题时

| 现象                       | 检查方法                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------- |
| 只能看到 15 秒选项         | 检查是否打开了演示链接，或选择了「即时演示」。在自己的独立站登录后选择「网站」         |
| 网址打开后返回 403         | 核对 HTTPS 来源、反向代理的 Host 和域名，避免混用平台域名和自定义域名                  |
| 登录后仍回到登录页         | 检查本站 Cookie、服务重启和实例数量。频繁尝试后请等待一分钟                            |
| 有登录页但测试无法访问目标 | 核对站点授权、最终网址、代理、网络出口和目标限制。公网测试只读，第三方资源和重定向受限 |
| 任务失去连接               | 查看任务历史，确认任务是否已创建。应用不会自动重复提交。休眠或重启可能中断任务         |

1 万人代表合成人群。实际浏览器代表数、成功加载数、步骤和截图请以报告为准。公网巡检有单次、附加观察 2 分钟或 15 分钟三种选择。公网不做负载测试。没有足够证据时不出综合分。详见[评分与证据](SCORING.md)。

## English

**Host your own site.** Point one DNS name at a Linux server with Docker Compose v2, OpenSSL and inbound TCP 80/443. Extract the full source ZIP, change into its root and run `sh site.sh qa.example.com` with your hostname. Read the private owner password in `.env.site` on the server. Caddy manages HTTPS. The backend stays on the internal network. No Git checkout, ChatGPT, GitHub account or model key is required to run the service.

Check that `/healthz` returns `OK` and a signed-out visit to `/api/missions` returns 401 at your actual HTTPS origin. Use **Settings → Open on phone** for a QR code containing just that origin. Sign in separately on the phone. There is one shared owner and up to eight sessions, each lasting up to 12 hours. Only inspect targets with permission. Public inspections are read-only and rate-limited.

**Maintain your data.** Use `sh site.sh status`, `check`, `backup`, `stop` and `start`. The SQLite volume and backups contain private reports and screenshots. To migrate, use `sh site.sh init qa.example.com` on a new host, `sh site.sh restore /path/to/trusted.sqlite` into an empty volume, then `sh site.sh start`. Check history before retiring the old site. To rotate the password edit `.env.site` and run `sh site.sh start`.

**Alternative hosts.** Templates for [Render](../render.yaml) and [Railway](../railway.json) use the Dockerfile. Use one replica and `/healthz`. Set `HAMOMO_STANDALONE=1` and a 16–256 character private `HAMOMO_OWNER_PASSWORD`. Set `HAMOMO_PUBLIC_ORIGIN` to your exact HTTPS origin or use the platform-provided domain. Mount persistent storage at `/data` writable by UID 1000. For temporary trials set `HAMOMO_TEMPORARY_STORAGE=1`. Free instances can sleep or lose data. `HAMOMO_LOW_MEMORY=1` serializes local browser profiles. See [security](../SECURITY.md) before deploying.

**Desktop use.** Extract the matching portable ZIP. Open `Hamomo.cmd` on Windows x64, `Hamomo.command` on Apple silicon or Intel Macs, or run `sh hamomo.sh` on Linux x64. Keep Chrome, Edge or Chromium installed. The full app opens at `http://127.0.0.1:4100/` on that computer. Stop with `Ctrl+C`. History stays under `~/.hamomo`. Launchers are unsigned. Check the source and checksums before running any package.

## 自行打包 / Build the portable ZIPs

需要 Node.js 24、npm 和 Python 3.10+。在干净的源码目录执行以下命令。脚本从 Node.js 官网取得指定版本并对照固定 SHA-256 校验，加入已锁定的生产依赖、浏览器界面、站主登录、启动器和相关许可。运行包里不带个人数据和密码。只需一个系统时，可在最后加 `--platform Windows-x64` 等参数。

```sh
npm ci
npm run build
python3 tools/portable/pack.py dist/node --fetch
```

With Node 24, npm and Python 3.10+, the commands above build all four ZIPs in `dist/`. Omit `--fetch` if the four official Node archives are already in `dist/node`. The packager verifies the pinned hashes before reading any binary. On a matching host, unpack the result and run `node tests/portable.mjs /path/to/Hamomo` with port 4100 free. The smoke test uses a temporary database and an in-memory HTML page.

### 核对发布包 / Verify published files

发布页中的 `Hamomo-SHA256SUMS.txt` 列出本次提供的运行包和 `Hamomo-Independent-Site-版本号.zip` 的校验值。每次发布都包含 Windows x64 和 Linux x64。Mac 包以发布页标出的芯片架构为准。没有对应安装包时，可以通过浏览器访问自己部署的独立站。请确认来源可信，在文件所在目录执行适合本机的命令，并把结果与同名文件的记录比对。GitHub 自带的两份源码下载会使用不同的压缩选项。

| 系统               | 示例                                                      |
| ------------------ | --------------------------------------------------------- |
| Windows PowerShell | `Get-FileHash .\Hamomo-Windows-x64.zip -Algorithm SHA256` |
| macOS              | `shasum -a 256 Hamomo-Mac-Apple.zip`                      |
| Linux              | `sha256sum Hamomo-Linux-x64.zip`                          |

### Release checks for maintainers

Pushes to main build all four desktop ZIPs. To publish a subset, start **Hamomo CI** manually on main. Select `mac_targets` to include both Mac architectures (`both`), just one (`intel` or `apple`), or neither (`none`). This replaces the former `x64_only` switch, which corresponds to `intel`. Every choice includes the complete independent site, Windows x64, Linux x64 and a manifest covering exactly the requested downloads.

Use **Publish Hamomo showcase** on the same revision with the ID of an empty draft, the successful CI run ID and the independently computed SHA-256 of `Hamomo-SHA256SUMS.txt`. Use the same `mac_targets` choice in both workflows. The tag must identify this commit, or its parent when the only change is the board. The job checks the exact set of successful native tests, the manifest and each file before copying them into the unpublished draft. A failed, cancelled or incomplete run is ineligible. Review the draft and name its supported systems before publication. Leave all inputs at their defaults to deploy the static showcase alone.

CI checks that the selected desktop ZIP matches the runner architecture. It also runs the included Node executable and checks its platform and CPU before starting the local site. Apple silicon uses a standard ARM64 macOS runner. Intel Macs use a separate x64 runner. If no machine was assigned, check the job annotations and retry the affected platform. A queue timeout gives no evidence about browser compatibility.
