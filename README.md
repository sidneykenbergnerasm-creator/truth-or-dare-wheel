# 真心话大冒险圆形转盘

这是一个手机浏览器优先的多人真心话大冒险网页：

- React + Vite
- Firebase Firestore 实时同步
- 房间制：`网站地址/?room=candy-4821`
- 可爱卡通彩色转盘
- 真心话 / 大冒险模式切换
- 浏览器 Web Audio 音效，不需要额外音频文件
- 房间共享题库，可批量编辑
- 最近结果实时同步给所有房间成员
- 默认真心话 50 条，大冒险 50 条
- 每次转盘显示 16 个题目
- 房间内已抽题目默认不重复，可手动重置

---

## 1. 本地运行

先安装 Node.js，建议 Node.js 18 或更高版本。

进入项目目录：

```bash
cd truth-or-dare-wheel
npm install
npm run dev
```

终端会显示类似：

```bash
http://localhost:5173/
```

打开这个地址即可。

---

## 2. 创建 Firebase 项目

1. 打开 Firebase 控制台。
2. 创建一个新项目。
3. 添加 Web App。
4. 复制 Firebase 配置信息。
5. 创建 Firestore Database。
6. 测试阶段可以先使用下面的开发规则。

---

## 3. 配置 Firebase

在项目根目录新建 `.env.local`：

```bash
VITE_FIREBASE_API_KEY=你的apiKey
VITE_FIREBASE_AUTH_DOMAIN=你的项目.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=你的项目id
VITE_FIREBASE_STORAGE_BUCKET=你的项目.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=你的senderId
VITE_FIREBASE_APP_ID=你的appId
```

然后重新运行：

```bash
npm run dev
```

---

## 4. Firestore 测试规则

开发测试阶段可以先用下面规则：

```js
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    match /rooms/{roomId} {
      allow read, write: if true;

      match /records/{recordId} {
        allow read, write: if true;
      }
    }
  }
}
```

注意：这个规则适合测试，不适合正式公开长期使用。正式上线建议增加登录、房主权限或房间密码。

---

## 5. Vercel 部署

1. 把项目上传到 GitHub。
2. 打开 Vercel。
3. Import Project，选择这个仓库。
4. Framework Preset 选择 Vite。
5. Build Command：

```bash
npm run build
```

6. Output Directory：

```bash
dist
```

7. 在 Vercel 的 Environment Variables 中添加 Firebase 环境变量：

```bash
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_STORAGE_BUCKET
VITE_FIREBASE_MESSAGING_SENDER_ID
VITE_FIREBASE_APP_ID
```

8. 点击 Deploy。

部署完成后，打开网站，就可以创建房间并复制链接给朋友。

---

## 6. 使用方式

1. 打开网页。
2. 输入昵称，也可以不填。
3. 点击“创建可爱房间”。
4. 点击“复制邀请链接”发给朋友。
5. 选择“真心话”或“大冒险”。
6. 点击“开始”。
7. 所有人都会看到抽到的结果。
8. 可以编辑题库、恢复默认题库、清空记录、重置已抽题目。

---

## 7. 文件结构

```text
truth-or-dare-wheel/
├── package.json
├── index.html
├── README.md
└── src/
    ├── App.jsx
    ├── defaults.js
    ├── firebase.js
    ├── main.jsx
    └── style.css
```

---

## 8. 后续可扩展功能

可以继续加：

- 房主权限
- 房间密码
- 在线玩家列表
- 轮流抽题
- 自定义主题颜色
- 抽题惩罚积分
- 扫码加入房间
- 手机震动反馈
