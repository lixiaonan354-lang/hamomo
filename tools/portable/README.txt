Hamomo 灰模 · 独立运行版

先把整个文件夹解压到本地磁盘，保留原有目录结构。需要已有的 Chrome、Edge 或 Chromium。
本包包含 Node.js 24.22.3、服务器、编译过的工作台、性格分析和浏览器测试组件。
本机使用无需安装 Docker，不需要 ChatGPT、GitHub 或模型密钥。
依赖许可文件位于 runtime、notices 和 node_modules 中。请保留这些文件。

Windows x64   双击 Hamomo.cmd
macOS        打开 Hamomo.command
Linux x64    在本目录执行 sh hamomo.sh

启动后访问 http://127.0.0.1:4100/，保持启动窗口打开，按 Ctrl+C 停止。
如果标准目录中找不到浏览器，可用 HAMOMO_CHROMIUM 指定可执行文件的完整路径。
若系统提示无法验证程序来源，请先校验包的来源和完整性，或从源码自行构建。

这是本机入口，默认仅当前电脑可访问。请在可信设备上运行，不要公开转发 4100 端口。
手机访问需要在服务器上部署带登录和 HTTPS 的独立站。使用站主密码登录，再在设置里打开「手机访问」。
数据保存在当前账号主目录的 .hamomo 文件夹。更新时先停止服务并备份该目录。
请仅检查自己拥有或已获授权的网站。公网测试只读、限速，万人社会为模拟人群。

Hamomo · Portable workspace

Extract the complete folder. Launch Hamomo.cmd on Windows, Hamomo.command on macOS,
or sh hamomo.sh on Linux. Keep the terminal open and visit http://127.0.0.1:4100/.
Use Ctrl+C to stop. Chrome, Edge or Chromium must be available on the computer.
Set HAMOMO_CHROMIUM if your browser is in a non-standard location.
The bundled Node runtime is in runtime/ together with its license.
Package notices and licenses are included in node_modules/.

The default workspace is loopback only, for a trusted local computer.
Never expose its unprotected port. Phone access requires the owner-protected HTTPS site.
Only test sites you own or have permission to inspect. Public checks are rate-limited and read-only.
Data lives in .hamomo under the current user's home directory. Stop the app before copying it.
Third-party notices are included in runtime, notices and node_modules.
