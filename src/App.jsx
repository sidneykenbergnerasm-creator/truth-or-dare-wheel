import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  db,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  deleteDoc,
  getDocs
} from "./firebase";
import { DEFAULT_BANKS } from "./defaults";

const MODE_LABEL = {
  truth: "真心话",
  dare: "大冒险"
};

const CUTE_WORDS = ["candy", "bunny", "panda", "peach", "momo", "star", "cookie", "milk", "bubble"];
const COLORS = ["#ff8fab", "#ffc75f", "#f9f871", "#80ed99", "#72ddf7", "#a0c4ff", "#bdb2ff", "#ffafcc"];
const MAX_WHEEL_ITEMS = 16;
const MAX_RECORDS = 20;

function makeRoomId() {
  const word = CUTE_WORDS[Math.floor(Math.random() * CUTE_WORDS.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${word}-${num}`;
}

function makePlayerName() {
  return `玩家${Math.floor(100 + Math.random() * 900)}`;
}

function normalizeLines(text) {
  return text
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
}

function pickWheelItems(bank, drawnIndexes) {
  if (!bank.length) return [];

  const available = bank
    .map((text, index) => ({ text, index }))
    .filter((item) => !drawnIndexes.includes(item.index));

  const pool = available.length ? available : bank.map((text, index) => ({ text, index }));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(MAX_WHEEL_ITEMS, shuffled.length));
}

function trimText(text, len = 8) {
  return text.length > len ? `${text.slice(0, len)}…` : text;
}

function makeWheelBackground(items) {
  if (!items.length) return "#ffffff";
  const step = 100 / items.length;
  const parts = items.map((_, index) => {
    const start = (index * step).toFixed(3);
    const end = ((index + 1) * step).toFixed(3);
    return `${COLORS[index % COLORS.length]} ${start}% ${end}%`;
  });
  return `conic-gradient(from -90deg, ${parts.join(", ")})`;
}

function getRoomFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("room") || "";
}

function setRoomToUrl(roomId) {
  const url = new URL(window.location.href);
  url.searchParams.set("room", roomId);
  window.history.replaceState({}, "", url.toString());
}

export default function App() {
  const [roomId, setRoomId] = useState(getRoomFromUrl());
  const [joinInput, setJoinInput] = useState("");
  const [nickname, setNickname] = useState(localStorage.getItem("truthWheelNickname") || "");
  const [room, setRoom] = useState(null);
  const [mode, setMode] = useState("truth");
  const [wheelItems, setWheelItems] = useState([]);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [resultModal, setResultModal] = useState(null);
  const [showEditor, setShowEditor] = useState(false);
  const [truthText, setTruthText] = useState(DEFAULT_BANKS.truth.join("\n"));
  const [dareText, setDareText] = useState(DEFAULT_BANKS.dare.join("\n"));
  const [soundOn, setSoundOn] = useState(localStorage.getItem("truthWheelSound") !== "off");
  const audioCtxRef = useRef(null);

  const recordsPath = roomId ? collection(db, "rooms", roomId, "records") : null;

  const playerName = useMemo(() => {
    if (nickname.trim()) return nickname.trim();
    const cached = localStorage.getItem("truthWheelAutoName");
    if (cached) return cached;
    const name = makePlayerName();
    localStorage.setItem("truthWheelAutoName", name);
    return name;
  }, [nickname]);

  const banks = room?.banks || DEFAULT_BANKS;
  const currentBank = banks[mode] || [];
  const currentDrawn = room?.drawn?.[mode] || [];
  const inviteLink = roomId ? `${window.location.origin}${window.location.pathname}?room=${roomId}` : "";
  const wheelBackground = makeWheelBackground(wheelItems);

  // 初始化或监听房间。
  useEffect(() => {
    if (!roomId) return;

    setRoomToUrl(roomId);
    localStorage.setItem("truthWheelLastRoom", roomId);

    const roomRef = doc(db, "rooms", roomId);

    async function ensureRoom() {
      try {
        const snap = await getDoc(roomRef);
        if (!snap.exists()) {
          await setDoc(roomRef, {
            roomId,
            banks: DEFAULT_BANKS,
            drawn: { truth: [], dare: [] },
            lastResult: null,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        }
      } catch (error) {
        console.warn("Firebase 房间初始化失败，将先使用本地模式：", error);
      }
    }

    ensureRoom();

    const unsub = onSnapshot(
      roomRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setRoom(data);
          setTruthText((data.banks?.truth || DEFAULT_BANKS.truth).join("\n"));
          setDareText((data.banks?.dare || DEFAULT_BANKS.dare).join("\n"));

          if (data.lastResult) {
            setResultModal(data.lastResult);
          }
        }
      },
      (error) => {
        console.warn("Firebase 实时监听失败，将先使用本地模式：", error);
      }
    );

    return () => unsub();
  }, [roomId]);

  // 题库或模式变化时刷新当前盘面。
  // 这里不强制等待 Firebase 房间加载，这样本地未配置 Firebase 时也能先看到并点击转盘。
  useEffect(() => {
    setWheelItems(pickWheelItems(currentBank, currentDrawn));
  }, [mode, currentBank.length, currentDrawn.length]);

  // 保存昵称和音效开关。
  useEffect(() => {
    localStorage.setItem("truthWheelNickname", nickname);
  }, [nickname]);

  useEffect(() => {
    localStorage.setItem("truthWheelSound", soundOn ? "on" : "off");
  }, [soundOn]);

  function getAudioCtx() {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtxRef.current;
  }

  // 用 Web Audio 生成简单提示音，不需要外部音频文件。
  function playTone(freq = 660, duration = 0.08, type = "sine", gainValue = 0.05) {
    if (!soundOn) return;
    const ctx = getAudioCtx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.value = freq;
    gain.gain.value = gainValue;
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + duration);
  }

  function playTickSeries() {
    if (!soundOn) return;
    let count = 0;
    const timer = setInterval(() => {
      playTone(440 + (count % 4) * 80, 0.04, "square", 0.025);
      count++;
      if (count > 18) clearInterval(timer);
    }, 95);
  }

  function playWinSound() {
    if (!soundOn) return;
    setTimeout(() => playTone(660, 0.09, "sine", 0.05), 0);
    setTimeout(() => playTone(880, 0.11, "sine", 0.05), 120);
    setTimeout(() => playTone(1040, 0.14, "sine", 0.05), 260);
  }

  async function createRoom(customId = "") {
    const newRoomId = (customId || makeRoomId()).trim();
    if (!newRoomId) return alert("请输入房间号");
    const roomRef = doc(db, "rooms", newRoomId);
    const snap = await getDoc(roomRef);

    if (!snap.exists()) {
      await setDoc(roomRef, {
        roomId: newRoomId,
        banks: DEFAULT_BANKS,
        drawn: { truth: [], dare: [] },
        lastResult: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    setRoomId(newRoomId);
  }

  function joinRoom() {
    const target = joinInput.trim();
    if (!target) return alert("请输入房间号");
    setRoomId(target);
  }

  async function spinWheel() {
    if (!roomId || spinning || !wheelItems.length) return;

    const idx = Math.floor(Math.random() * wheelItems.length);
    const selected = wheelItems[idx];

    const oneSlice = 360 / wheelItems.length;
    const pointerAngle = 270;
    const selectedCenter = idx * oneSlice + oneSlice / 2;
    const extraRounds = 5 + Math.floor(Math.random() * 3);
    const targetRotation = rotation + extraRounds * 360 + (pointerAngle - selectedCenter);

    setSpinning(true);
    setRotation(targetRotation);
    playTickSeries();

    setTimeout(async () => {
      const result = {
        player: playerName,
        mode,
        modeLabel: MODE_LABEL[mode],
        text: selected.text,
        itemIndex: selected.index,
        createdAtMs: Date.now()
      };

      const nextDrawn = Array.from(new Set([...(room?.drawn?.[mode] || []), selected.index]));
      const allDrawn = nextDrawn.length >= currentBank.length;
      const drawnPatch = {
        ...(room?.drawn || { truth: [], dare: [] }),
        [mode]: allDrawn ? [] : nextDrawn
      };

      // 如果 Firebase 已经配置并且房间成功加载，就同步到云端；
      // 如果还没配置 Firebase，也允许本地先转起来，方便小白先测试页面效果。
      if (room) {
        const roomRef = doc(db, "rooms", roomId);

        await updateDoc(roomRef, {
          drawn: drawnPatch,
          lastResult: result,
          updatedAt: serverTimestamp()
        });

        await addDoc(recordsPath, {
          ...result,
          createdAt: serverTimestamp()
        });

        await pruneRecords();
      }

      setResultModal(result);
      setSpinning(false);
      playWinSound();
    }, 4300);
  }

  async function pruneRecords() {
    if (!recordsPath) return;
    const q = query(recordsPath, orderBy("createdAtMs", "desc"), limit(60));
    const snap = await getDocs(q);
    const docs = snap.docs;
    const extra = docs.slice(MAX_RECORDS);
    await Promise.all(extra.map((d) => deleteDoc(d.ref)));
  }

  async function saveBanks() {
    const truth = normalizeLines(truthText);
    const dare = normalizeLines(dareText);

    if (truth.length < 2 || dare.length < 2) {
      alert("真心话和大冒险至少各保留 2 条。");
      return;
    }

    await updateDoc(doc(db, "rooms", roomId), {
      banks: { truth, dare },
      drawn: { truth: [], dare: [] },
      updatedAt: serverTimestamp()
    });

    setShowEditor(false);
  }

  async function restoreDefaultBanks() {
    if (!window.confirm("确定恢复默认题库吗？当前房间题库会被覆盖。")) return;
    await updateDoc(doc(db, "rooms", roomId), {
      banks: DEFAULT_BANKS,
      drawn: { truth: [], dare: [] },
      updatedAt: serverTimestamp()
    });
  }

  async function resetDrawn() {
    if (!window.confirm("确定重置已抽题目吗？重置后题目可以重新抽到。")) return;
    await updateDoc(doc(db, "rooms", roomId), {
      drawn: { truth: [], dare: [] },
      updatedAt: serverTimestamp()
    });
  }

  async function clearRecords() {
    if (!window.confirm("确定清空最近记录吗？")) return;
    const snap = await getDocs(collection(db, "rooms", roomId, "records"));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
    await updateDoc(doc(db, "rooms", roomId), {
      lastResult: null,
      updatedAt: serverTimestamp()
    });
    setResultModal(null);
  }

  async function copyInviteLink() {
    await navigator.clipboard.writeText(inviteLink);
    alert("邀请链接已复制！");
  }

  if (!roomId) {
    return (
      <div className="page landing">
        <div className="cloud cloud-a">☁️</div>
        <div className="cloud cloud-b">☁️</div>

        <main className="home-card">
          <div className="logo-badge">🎡</div>
          <h1>真心话大冒险转盘</h1>
          <p>创建一个可爱房间，把链接发给朋友，一起实时看到彼此抽到的题目。</p>

          <label className="field">
            <span>你的昵称</span>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="不填也可以，会自动生成"
            />
          </label>

          <div className="home-actions">
            <button className="primary" onClick={() => createRoom()}>
              创建可爱房间
            </button>
          </div>

          <div className="join-box">
            <input
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
              placeholder="输入房间号，例如 candy-4821"
            />
            <button onClick={joinRoom}>加入</button>
          </div>

          <details className="custom-room">
            <summary>自己输入房间号</summary>
            <div className="join-box">
              <input
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="例如 my-party"
              />
              <button onClick={() => createRoom(joinInput)}>创建/进入</button>
            </div>
          </details>
        </main>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <h1>🎡 真心话大冒险</h1>
          <p>房间：<strong>{roomId}</strong></p>
        </div>
        <button className="small ghost" onClick={() => setRoomId("")}>换房间</button>
      </header>

      <section className="panel profile-panel">
        <label className="field compact">
          <span>你的昵称</span>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder={playerName}
          />
        </label>
        <button className="small" onClick={copyInviteLink}>复制邀请链接</button>
        <button className="small ghost" onClick={() => setSoundOn(!soundOn)}>
          {soundOn ? "🔊 音效开" : "🔇 音效关"}
        </button>
      </section>

      <section className="mode-tabs">
        <button className={mode === "truth" ? "active" : ""} onClick={() => setMode("truth")}>
          💗 真心话
        </button>
        <button className={mode === "dare" ? "active" : ""} onClick={() => setMode("dare")}>
          ⚡ 大冒险
        </button>
      </section>

      <section className="wheel-wrap">
        <div className="pointer">▼</div>

        <div
          className={`wheel ${spinning ? "is-spinning" : "clickable"}`}
          onClick={spinWheel}
          title="点击转盘开始"
          style={{
            transform: `rotate(${rotation}deg)`,
            background: wheelBackground
          }}
        >
          {wheelItems.map((item, index) => {
            const angle = 360 / Math.max(wheelItems.length, 1);
            const rotate = index * angle;
            const color = COLORS[index % COLORS.length];
            return (
              <div
                className="slice"
                key={`${item.index}-${item.text}`}
                style={{
                  transform: `rotate(${rotate}deg) skewY(${90 - angle}deg)`,
                  background: color
                }}
              >
                <span
                  style={{
                    transform: `skewY(-${90 - angle}deg) rotate(${angle / 2}deg)`
                  }}
                >
                  {trimText(item.text)}
                </span>
              </div>
            );
          })}
          <div className="wheel-center">✨</div>
        </div>
      </section>

      <section className="spin-panel">
        <button className="spin-button" onClick={spinWheel} disabled={spinning || !wheelItems.length}>
          {spinning ? "转动中..." : `开始${MODE_LABEL[mode]}`}
        </button>
        <p>
          当前题库 {currentBank.length} 条，已抽 {currentDrawn.length} 条。
          {currentDrawn.length >= currentBank.length ? " 已抽完，可重置。" : ""}
        </p>
      </section>

      <section className="panel button-grid">
        <button onClick={() => setShowEditor(true)}>编辑题库</button>
        <button onClick={resetDrawn}>重置已抽题目</button>
        <button onClick={clearRecords}>清空最近记录</button>
        <button onClick={restoreDefaultBanks}>恢复默认题库</button>
      </section>

      <Records roomId={roomId} />

      {resultModal && (
        <div className="modal-backdrop" onClick={() => setResultModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-emoji">{resultModal.mode === "truth" ? "💗" : "⚡"}</div>
            <h2>
              {resultModal.player === playerName ? "你抽到了" : `${resultModal.player} 抽到了`}
            </h2>
            <p className="mode-pill">{resultModal.modeLabel}</p>
            <p className="result-text">{resultModal.text}</p>
            <button className="primary" onClick={() => setResultModal(null)}>知道啦</button>
          </div>
        </div>
      )}

      {showEditor && (
        <div className="modal-backdrop">
          <div className="editor-card">
            <h2>编辑房间题库</h2>
            <p>一行一个题目。保存后会同步给房间里的所有人，并重置已抽记录。</p>

            <label>
              <strong>真心话</strong>
              <textarea value={truthText} onChange={(e) => setTruthText(e.target.value)} />
            </label>

            <label>
              <strong>大冒险</strong>
              <textarea value={dareText} onChange={(e) => setDareText(e.target.value)} />
            </label>

            <div className="editor-actions">
              <button className="primary" onClick={saveBanks}>保存题库</button>
              <button onClick={() => setShowEditor(false)}>取消</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Records({ roomId }) {
  const [records, setRecords] = useState([]);

  useEffect(() => {
    if (!roomId) return;

    const recordsRef = collection(db, "rooms", roomId, "records");
    const q = query(recordsRef, orderBy("createdAtMs", "desc"), limit(MAX_RECORDS));

    const unsub = onSnapshot(q, (snap) => {
      setRecords(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    return () => unsub();
  }, [roomId]);

  return (
    <section className="panel records">
      <h2>最近记录</h2>
      {!records.length && <p className="empty">还没有人抽题，快开始第一轮吧！</p>}
      {records.map((record) => (
        <div className="record" key={record.id}>
          <div>
            <strong>{record.player}</strong>
            <span>{record.modeLabel}</span>
          </div>
          <p>{record.text}</p>
        </div>
      ))}
    </section>
  );
}
