# Personal Blog

## 本地构建

1. 安装 Node.js 24.4 或更高版本，在项目根目录运行 `npm ci` 和 `npm run setup`。
2. 将准备好的 Markdown 笔记和附件放入 `.local/notes/`，保留目录结构。
3. 在 `.local/notes/site/` 下放入 `config.yaml`、`quotes.json` 和 `illustration.svg`。可选的 `icon.png` 用作浏览器标签页图标，建议使用正方形 PNG。首次配置可复制 `site.example/` 到该目录，填写站名和域名后运行以下命令。

```sh
npm run build
```

静态文件输出到 `.local/public/`。运行 `npm run dev` 后打开 <http://localhost:8080> 预览。

也可以直接指定包含 `site/` 的公开笔记目录，例如 `npm run build -- ./notes` 或 `npm run dev -- ./notes`。

## 使用容器

1. 准备 `compose.yaml`。将上述站点文件放入 `content.zip` 根目录的 `site/`，与公开笔记一起发布。构建时会将 `site/` 移出文章和附件目录。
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

4. 看到 `Built /output` 后，将静态网站服务器的根目录指向 `BLOG_OUTPUT`。容器默认每天北京时间 04:00 检查新 Release。修改摘录或插画后发布新 Release 即可。要立即更新，运行 `docker restart personal-blog`。
