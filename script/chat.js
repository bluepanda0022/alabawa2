import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, setDoc, Timestamp, where } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, configured, db } from "./firebase.js";

const roomList = document.getElementById("chatRoomList");
const messages = document.getElementById("chatMessages");
const roomModal = document.getElementById("roomModal");
const roomForm = document.getElementById("roomForm");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const sendButton = chatForm.querySelector("button");
let currentUser = null;
let isAdmin = false;
let rooms = [];
let selectedRoom = null;
let unsubscribeMessages = null;
let presences = [];
let activePresenceRoomId = null;
let presenceTimer = null;

function formatDate(timestamp) { return timestamp?.toDate ? new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit" }).format(timestamp.toDate()) : "방금"; }
function toggleModal(opened) { roomModal.classList.toggle("show", opened); roomModal.setAttribute("aria-hidden", String(!opened)); }
function setRoomMessage(text, success = false) { const target = document.getElementById("roomMessage"); target.textContent = text; target.classList.toggle("success", success); }
function anonymousAlias(roomId) {
  if (!currentUser) return "익명";
  const key = `alabwa-chat-alias-${roomId}-${currentUser.uid}`;
  let alias = localStorage.getItem(key);
  if (!alias) { alias = `익명 ${Math.floor(Math.random() * 9000) + 1000}`; localStorage.setItem(key, alias); }
  return alias;
}
function canDeleteRoom() { return Boolean(selectedRoom && (selectedRoom.ownerId === currentUser?.uid || isAdmin)); }
function canDeleteMessage(message) { return Boolean(currentUser && (message.authorId === currentUser.uid || selectedRoom?.ownerId === currentUser.uid || isAdmin)); }
function participantCount(roomId) { return presences.filter((item) => item.roomId === roomId && item.expiresAt?.toMillis?.() > Date.now()).length; }
async function updatePresence() {
  if (!currentUser || !activePresenceRoomId || !db) return;
  await setDoc(doc(db, "chatPresence", `${activePresenceRoomId}_${currentUser.uid}`), { roomId: activePresenceRoomId, userId: currentUser.uid, expiresAt: Timestamp.fromMillis(Date.now() + 120000), updatedAt: serverTimestamp() }, { merge: true });
}
async function clearPresence() { if (currentUser && activePresenceRoomId) { try { await deleteDoc(doc(db, "chatPresence", `${activePresenceRoomId}_${currentUser.uid}`)); } catch {} } activePresenceRoomId = null; }
function renderRooms() {
  document.getElementById("roomCount").textContent = String(rooms.length);
  if (!rooms.length) { roomList.innerHTML = '<p class="chat-empty">아직 열린 채팅방이 없습니다.<br>첫 번째 방을 만들어 보세요.</p>'; return; }
  roomList.replaceChildren(...rooms.map((room) => {
    const button = document.createElement("button"); button.type = "button"; button.className = "chat-room-item"; button.classList.toggle("active", room.id === selectedRoom?.id);
    const title = document.createElement("strong"); title.textContent = room.title;
    const description = document.createElement("small"); description.textContent = `${participantCount(room.id)}명 참여 · ${room.description || "익명으로 자유롭게 이야기해요."}`;
    button.append(title, description); button.addEventListener("click", () => openRoom(room)); return button;
  }));
}
function renderMessages(items) {
  if (!items.length) { messages.innerHTML = '<p class="chat-placeholder">아직 대화가 없습니다.<br>첫 메시지를 남겨보세요.</p>'; return; }
  const visibleItems = items.slice(-100);
  const messageElements = visibleItems.map((item) => {
    const article = document.createElement("article"); article.className = "chat-message"; article.classList.toggle("mine", item.authorId === currentUser?.uid);
    const meta = document.createElement("div"); const alias = document.createElement("strong"); alias.textContent = item.alias || "익명"; const date = document.createElement("small"); date.textContent = formatDate(item.createdAt); meta.append(alias, date);
    const body = document.createElement("p"); body.textContent = item.body; article.append(meta, body);
    if (canDeleteMessage(item)) { const remove = document.createElement("button"); remove.type = "button"; remove.textContent = item.authorId === currentUser?.uid ? "삭제" : "관리자 삭제"; remove.addEventListener("click", async () => { if (!confirm("이 메시지를 삭제할까요?")) return; try { await deleteDoc(doc(db, "chatMessages", item.id)); } catch { alert("메시지를 삭제하지 못했습니다."); } }); article.append(remove); }
    return article;
  });
  if (items.length > visibleItems.length) {
    const limitNotice = document.createElement("p"); limitNotice.className = "chat-history-limit"; limitNotice.textContent = "최근 메시지 100개만 표시합니다.";
    messages.replaceChildren(limitNotice, ...messageElements);
  } else messages.replaceChildren(...messageElements);
  messages.scrollTop = messages.scrollHeight;
}
function openRoom(room) {
  if (activePresenceRoomId && activePresenceRoomId !== room.id) clearPresence();
  selectedRoom = room; renderRooms();
  document.getElementById("chatRoomTitle").textContent = room.title;
  document.getElementById("chatRoomDescription").textContent = room.description || "익명으로 자유롭게 이야기해요.";
  document.getElementById("chatRoomParticipants").textContent = `현재 참여 ${participantCount(room.id)}명`;
  document.getElementById("deleteRoomButton").hidden = !canDeleteRoom();
  chatInput.disabled = !currentUser; sendButton.disabled = !currentUser; chatInput.placeholder = currentUser ? "익명으로 메시지를 입력하세요" : "로그인 후 대화할 수 있습니다.";
  if (unsubscribeMessages) unsubscribeMessages();
  if (currentUser) { activePresenceRoomId = room.id; updatePresence(); }
  unsubscribeMessages = onSnapshot(query(collection(db, "chatMessages"), where("roomId", "==", room.id)), (snapshot) => {
    const items = snapshot.docs.map((item) => ({ id: item.id, ...item.data() })); items.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0)); renderMessages(items);
  }, () => { messages.innerHTML = '<p class="chat-placeholder">메시지를 불러올 수 없습니다.</p>'; });
}

document.getElementById("createRoomButton").addEventListener("click", () => { if (!currentUser) { document.getElementById("profileButton")?.click(); return; } roomForm.reset(); setRoomMessage(""); toggleModal(true); document.getElementById("roomTitle").focus(); });
document.getElementById("roomModalClose").addEventListener("click", () => toggleModal(false));
roomModal.addEventListener("click", (event) => { if (event.target === roomModal) toggleModal(false); });
roomForm.addEventListener("submit", async (event) => {
  event.preventDefault(); if (!currentUser) return setRoomMessage("로그인 후 채팅방을 만들 수 있습니다.");
  const submit = roomForm.querySelector("button[type=submit]"); submit.disabled = true;
  try { await addDoc(collection(db, "chatRooms"), { title: document.getElementById("roomTitle").value.trim(), description: document.getElementById("roomDescription").value.trim(), ownerId: currentUser.uid, createdAt: serverTimestamp() }); setRoomMessage("채팅방을 만들었습니다.", true); setTimeout(() => toggleModal(false), 300); }
  catch (error) { setRoomMessage(error.code === "permission-denied" ? "Firestore 규칙을 확인해주세요." : "채팅방 생성 중 오류가 발생했습니다."); }
  finally { submit.disabled = false; }
});
chatForm.addEventListener("submit", async (event) => {
  event.preventDefault(); if (!selectedRoom || !currentUser) { document.getElementById("profileButton")?.click(); return; }
  const body = chatInput.value.trim(); if (!body) return; sendButton.disabled = true;
  try { await addDoc(collection(db, "chatMessages"), { roomId: selectedRoom.id, authorId: currentUser.uid, alias: anonymousAlias(selectedRoom.id), body, createdAt: serverTimestamp() }); chatInput.value = ""; }
  catch (error) { alert(error.code === "permission-denied" ? "채팅방이 삭제되었거나 권한이 없습니다." : "전송하지 못했습니다."); }
  finally { sendButton.disabled = !currentUser; }
});
document.getElementById("deleteRoomButton").addEventListener("click", async () => {
  if (!canDeleteRoom() || !confirm("채팅방과 모든 대화가 삭제됩니다. 계속할까요?")) return;
  try { const roomId = selectedRoom.id; const [messageSnapshot, presenceSnapshot] = await Promise.all([getDocs(query(collection(db, "chatMessages"), where("roomId", "==", roomId))), getDocs(query(collection(db, "chatPresence"), where("roomId", "==", roomId)))]); await Promise.all([...messageSnapshot.docs, ...presenceSnapshot.docs].map((item) => deleteDoc(item.ref))); await deleteDoc(doc(db, "chatRooms", roomId)); activePresenceRoomId = null; selectedRoom = null; if (unsubscribeMessages) unsubscribeMessages(); messages.innerHTML = '<p class="chat-placeholder">채팅방이 삭제되었습니다.</p>'; chatInput.disabled = true; sendButton.disabled = true; }
  catch { alert("채팅방을 삭제하지 못했습니다."); }
});

if (!configured || !db) roomList.innerHTML = '<p class="chat-empty">Firebase 연결이 필요합니다.</p>';
else {
  onAuthStateChanged(auth, async (user) => { if (!user) clearPresence(); currentUser = user; isAdmin = false; if (user) { try { isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists(); } catch { isAdmin = false; } } if (selectedRoom) openRoom(selectedRoom); });
  onSnapshot(collection(db, "chatRooms"), (snapshot) => { rooms = snapshot.docs.map((item) => ({ id: item.id, ...item.data() })); rooms.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)); if (selectedRoom && !rooms.some((item) => item.id === selectedRoom.id)) { selectedRoom = null; messages.innerHTML = '<p class="chat-placeholder">채팅방이 삭제되었습니다.</p>'; } else if (selectedRoom) selectedRoom = rooms.find((item) => item.id === selectedRoom.id); renderRooms(); }, () => { roomList.innerHTML = '<p class="chat-empty">채팅방을 불러올 수 없습니다.</p>'; });
  onSnapshot(collection(db, "chatPresence"), (snapshot) => { presences = snapshot.docs.map((item) => item.data()); renderRooms(); if (selectedRoom) document.getElementById("chatRoomParticipants").textContent = `현재 참여 ${participantCount(selectedRoom.id)}명`; });
  presenceTimer = setInterval(updatePresence, 60000);
  window.addEventListener("pagehide", clearPresence);
}
