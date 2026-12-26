# FlowU

第 7 小组的校园闲置与互助网站。主分支 main 包含前端、Node.js 服务、SQLite 迁移、构建脚本和演示数据。

## 运行说明

请使用 Node.js 24 或更新版本，从仓库根目录执行以下命令。

```sh
npm run build
npm run seed-demo
npm start
```

第二步可选，会加入 17 条示例帖。默认访问 http://127.0.0.1:3000。前端或服务端源码变动后重新构建并重启。Windows 局域网演示可直接运行 Start-FlowU-LAN.cmd，详见[局域网启动说明](局域网启动说明.md)。

仓库不含真实账号、数据库或密钥。按需复制 .env.example 为 .env 并填写配置。课程开发舱需先确认 Node.js 版本、可用端口和平台提供的访问地址，再设置 FLOWU_HOST、FLOWU_PORT 和 FLOWU_ORIGIN。正式部署请使用 HTTPS，邮件凭据仅在服务器配置。请勿提交 .env、AccessKey 文件或运行时数据库。
