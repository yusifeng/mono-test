# 发版与发布 npm

## 1. release 命令用法

```bash
# 只改版本 + 构建 + 提交打 tag（不发 npm）
pnpm run release

# 交互选版本后，再发布到 npm
pnpm run release --publish

# 指定版本号
pnpm run release 1.0.4
pnpm run release 1.0.4 -- --publish

# 跳过 git（只改版本和构建，不 commit/tag）
pnpm run release 1.0.4 -- --no-git
```

**说明**：要传参数给脚本时，用 `--` 分隔，例如 `pnpm run release -- --publish`，这样 `--publish` 会传给 release 脚本。

---

## 2. 发版成功但发布 npm 失败时怎么办

**现象**：`pnpm run release 1.0.4` 已执行完（版本已改、已 commit、已打 tag），但之后执行 `pnpm -r publish --access public` 失败（网络、登录、OTP 等）。

**处理**：

1. **先别 push**  
   不要执行 `git push` / `git push --tags`，这样远程还没有这个版本 tag。

2. **修好发布环境**  
   检查 `npm whoami`、重新 `npm login`、或解决 OTP/网络问题。

3. **再发一次 npm**  
   ```bash
   pnpm -r publish --access public --no-git-checks
   ```
   版本和 dist 已经就绪，直接 publish 即可。

4. **发布成功后再 push**  
   ```bash
   git push && git push --tags
   ```

若已经 push 了 tag，而 npm 仍没发成功：  
- 可以修好后再次执行 `pnpm -r publish`（同一版本号未发布过即可）；  
- 若该版本号已在 npm 上存在，只能改版本号再走一遍 release（新版本号），然后 publish。

---

## 3. 固定流程小结

| 步骤 | 命令 |
|------|------|
| 改代码并提交 | `git add .`、`git commit -m "feat: xxx"` |
| 发版（含可选发布） | `pnpm run release` 或 `pnpm run release --publish` |
| 推送 | `git push && git push --tags` |
