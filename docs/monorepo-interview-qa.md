# Monorepo 面试题与答案（本仓实践相关）

以下只包含我们讨论并展开过的题目。

---

## 1. 什么是幽灵依赖？pnpm 为什么能避免？

**幽灵依赖**：代码里 `import` 了一个**没有在自己 `package.json` 里声明**的包，却能跑起来。

**例子**：项目只装了 `axios`，没装 `lodash`。axios 依赖 lodash，npm/yarn 会把 lodash 提升到顶层 `node_modules`，于是你写 `import _ from 'lodash'` 也能用——这就是幽灵依赖。一旦 axios 升级不再依赖 lodash，你的代码会突然报错。

**pnpm 为什么能避免**：pnpm 不用扁平化，每个包的 `node_modules` 里**只会有自己声明的依赖**的链接。没在 `package.json` 里写 lodash，就不会给你链 lodash，`import 'lodash'` 会直接报「找不到模块」。

---

## 2. pnpm 的 store 和项目里的 node_modules 是什么关系？

- **store**：依赖的真实文件存在**全局**（如 `~/.local/share/pnpm/store`），不在项目里。同一版本只存一份。
- **项目里**：能看到的是 **`node_modules/.pnpm`**，里面是按版本排好的目录，内容从 store 硬链接出来；各层 `node_modules`（根、packages/xxx）里的「包」多是**软链接**——有的链到 `.pnpm`（外部依赖），有的链到 **`packages/xxx`**（内部 workspace 包）。

所以：**一个链外部（.pnpm/store），一个链平行层级（packages/）。**

---

## 3. lockfile 的作用？为什么 monorepo 通常只保留一个 lockfile？

**作用**：记录整仓（根 + 所有 packages）用到的**每个依赖的精确版本**，保证任何人、任何环境执行 `pnpm install` 都得到同一棵依赖树。

**为什么只一个**：pnpm 设计是**在根目录执行一次 `pnpm install`**，根据这一份 `pnpm-lock.yaml` 把全仓依赖算完并装好。一个 lockfile = 一次从根安装 = 全仓版本一致。若每个包各一份 lockfile，版本容易漂移，也难维护。

和软链接的关系：lockfile 决定「装哪些、什么版本」；软链接是装完后的**实现方式**（不拷贝，用链接拼出 node_modules）。

---

## 4. 怎么保证构建顺序？

两种常见做法：

- **脚本里固定顺序**：在根 build 脚本里按依赖关系写死顺序（先 utils，再 shared，再 todo），依次执行。简单、可控。
- **工具按依赖图**：用 Turborepo / Nx，每个包声明依赖谁，工具按**依赖图**算拓扑序，自动决定先建谁、再建谁。

我们项目包不多，用脚本固定顺序；包多了或要增量可考虑 Turborepo/Nx。

---

## 5. Turborepo 和 Nx 有什么区别？

- **Turborepo**：偏「任务编排 + 缓存」，和现有 pnpm workspace 很好配合，轻量。
- **Nx**：除了编排和缓存，还有代码生成、依赖图/affected、依赖边界约束、CI 集成等，功能多、概念和配置也多。

一句话：Turborepo 专注「跑得快」；Nx 是「一整套 monorepo 工具链」。

---

## 6. 只构建/测试「受影响」的包（Affected）？

**思路**：用 **git diff** 看改了哪些文件 → 把改动映射到**直接改动的包** → 根据依赖图加上**依赖这些包的其他包** → 只对这些包跑 build/test，其余跳过。

**和粗粒度的关系**：粗粒度是**版本策略**（全仓一个版本）；affected 是**单次 CI 的优化**（这次只跑受影响的包）。不冲突，Vue 3 也可以既粗粒度发版又用 affected 做增量构建。

**一句话**：根据 git diff 的修改，查找受影响的包，跳过不受影响的部分。

---

## 7. 代码规范与约束 & CI/CD（一起说）

**面试：如何保证 monorepo 里依赖关系不乱、规范统一？发版流程、CI 怎么设计？**

### 代码规范与约束

- **全仓统一**：根目录一份 **ESLint + Prettier** 配置，各包继承或共用，保证风格、规则一致。
- **依赖边界**：用 **ESLint 规则**（如 `eslint-plugin-import` 或 Nx 的 module boundary）限制「某个包只能被哪几个包 import」。例如：`@my-monorepo/utils` 只允许 `shared`、`todo` 引用，其他包 import 就报错。这样依赖关系不会乱、不会出现「应用包反向依赖另一个应用包」。
- **总结**：规范统一靠统一 ESLint/Prettier；依赖不乱靠依赖边界规则 + 清晰的包分层（utils → shared → app）。

### CI/CD

- **每次 push：全量还是 affected？**  
  - 小仓或对速度不敏感：可以每次 **全量 build/test**，简单稳定。  
  - 包多、想省时间：用 **只跑 affected**（git diff → 受影响包 → 只对这些跑 build/test），前面第 6 点已说。
- **发版流程**：  
  - **本地**：在根目录跑 `pnpm run release`（或你们自己的 release 脚本），统一 bump 版本、打 tag、生成 CHANGELOG。  
  - **CI 发版**：用 **GitHub Actions** 等，在 tag push 或 release 分支合并时触发：跑 `pnpm install`、build、再执行 `pnpm run release` 或 `pnpm publish -r`，把包发到 npm。这样发版可审计、可复现，不依赖本地环境。
- **面试怎么答**：我们全仓统一 ESLint/Prettier，并用规则限制包之间的 import，保证依赖边界清晰；CI 上 push 时按需全量或 affected build/test，发版在 CI 里跑 release + publish，保证流程统一、可追溯。

---

## 8. Monorepo 里 TypeScript 怎么配置、如何保证类型在包之间正确？

- **包之间用包名引用**：用各包 **`package.json` 的 `exports`** 暴露入口，并写 **`types`** 指向 `.d.ts` 或源码，这样 TS 和构建工具都能解析到类型。也可在引用方用 tsconfig **`paths`** 指到对应包（偏开发时）。
- **子包各自一份 tsconfig**：每个包独立 `rootDir`/`outDir`，build 时开 **`declaration: true`** 产出 `.d.ts`，并在 exports 里暴露，保证被引用时类型正确。
- **保证类型正确**：库包产出声明文件并通过 exports/types 暴露；引用方通过包名 import，类型从依赖包解析；需要更严时可配合 **project references**（`composite` + `references`）。

总结：用包名 + 各包 exports/types + 各包独立 tsconfig 与 declaration，类型在包之间就能正确解析和检查。
