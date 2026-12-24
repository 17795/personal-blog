# Personal Blog

## 本地构建

1. 安装 Node.js 24.4 或更高版本，在项目根目录运行 `npm ci` 和 `npm run setup`。
2. 首次使用时将 `site.example/` 复制为 `site/`，在 `site/config.yaml` 中填写站名和域名。
3. 将准备好的 Markdown 笔记和附件放入 `.local/notes/`，保留目录结构。运行以下命令构建网站。

```sh
npm run build
```

静态文件输出到 `.local/public/`。运行 `npm run dev` 后打开 <http://localhost:8080> 预览。

已有笔记目录也可以直接指定路径，例如 `npm run build -- ./notes` 或 `npm run dev -- ./notes`。

## 使用容器

1. 将 `compose.yaml` 和配置好的 `site/` 放在同一目录。首次使用可从 `site.example/` 复制站点配置。
2. 确认笔记仓库的 Release 包含 `content.zip` 和 `content.zip.sha256`，准备有该仓库 Contents 只读权限的 GitHub Token。
3. 在该目录打开 Bash，替换下方的镜像地址、笔记仓库和输出路径。**每次发布都会清空 `BLOG_OUTPUT`，请使用专用目录。**

```bash
export COMPOSE_DISABLE_ENV_FILE=1
export BLOG_IMAGE=ghcr.io/owner/repo:latest
export NOTES_REPO=owner/notes
export BLOG_OUTPUT=/var/www/blog
read -rsp 'GitHub Token> ' GITHUB_TOKEN && echo
export GITHUB_TOKEN
docker compose up -d --pull always --no-build
docker compose logs -f builder
```

4. 看到 `Built /output` 后，将静态网站服务器的根目录指向 `BLOG_OUTPUT`。容器默认每天北京时间 04:00 检查新 Release。修改 `site/` 后，在同一终端运行 `docker compose restart builder` 重新构建。
