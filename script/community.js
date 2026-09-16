import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { addDoc, collection, deleteDoc, doc, limit, onSnapshot, orderBy, query, serverTimestamp, where } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
import { auth, configured, db } from "./firebase.js";

const categories = { free: "자유", question: "질문", info: "정보" };
const postList = document.getElementById("postList");
const postModal = document.getElementById("postModal");
const postForm = document.getElementById("postForm");
const postMessage = document.getElementById("postMessage");
const writeButton = document.getElementById("writePostButton");
const detailModal = document.getElementById("detailModal");
const commentList = document.getElementById("commentList");
const commentMessage = document.getElementById("commentMessage");
let activeCategory = "all";
let currentUser = null;
let posts = [];
let selectedPost = null;
let unsubscribeComments = null;

function togglePostModal(opened) {
  postModal.classList.toggle("show", opened);
  postModal.setAttribute("aria-hidden", String(!opened));
  if (opened) document.getElementById("postTitle").focus();
}

function formatDate(timestamp) {
  if (!timestamp?.toDate) return "방금 전";
  return new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(timestamp.toDate());
}

function displayName(item) {
  return item.isAnonymous ? "익명" : (item.authorName || "학생");
}

function setCommentMessage(text, success = false) {
  commentMessage.textContent = text;
  commentMessage.classList.toggle("success", success);
}

function closeDetail() {
  detailModal.classList.remove("show");
  detailModal.setAttribute("aria-hidden", "true");
  if (unsubscribeComments) unsubscribeComments();
  unsubscribeComments = null;
  selectedPost = null;
}

function renderComments(comments) {
  document.getElementById("commentCount").textContent = comments.length;
  if (!comments.length) {
    commentList.innerHTML = `<p class="no-comments">첫 댓글을 남겨보세요.</p>`;
    return;
  }
  commentList.replaceChildren(...comments.map((comment) => {
    const item = document.createElement("article");
    item.className = "comment-item";
    const author = document.createElement("strong");
    author.textContent = displayName(comment);
    const created = document.createElement("small");
    created.textContent = formatDate(comment.createdAt);
    const body = document.createElement("p");
    body.textContent = comment.body;
    item.append(author, created, body);
    if (currentUser?.uid === comment.authorId) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "comment-delete";
      remove.textContent = "삭제";
      remove.addEventListener("click", async () => {
        if (!confirm("이 댓글을 삭제할까요?")) return;
        try { await deleteDoc(doc(db, "comments", comment.id)); }
        catch { setCommentMessage("댓글 삭제 중 오류가 발생했습니다."); }
      });
      item.append(remove);
    }
    return item;
  }));
}

function openDetail(post) {
  selectedPost = post;
  document.getElementById("detailCategory").textContent = categories[post.category] || "자유";
  document.getElementById("detailTitle").textContent = post.title;
  document.getElementById("detailMeta").textContent = `${displayName(post)} · ${formatDate(post.createdAt)}`;
  document.getElementById("detailBody").textContent = post.body;
  document.getElementById("deletePostButton").hidden = currentUser?.uid !== post.authorId;
  setCommentMessage("");
  detailModal.classList.add("show");
  detailModal.setAttribute("aria-hidden", "false");
  if (unsubscribeComments) unsubscribeComments();
  unsubscribeComments = onSnapshot(query(collection(db, "comments"), where("postId", "==", post.id)), (snapshot) => {
    const comments = snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
    comments.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
    renderComments(comments);
  }, () => setCommentMessage("댓글을 불러올 수 없습니다."));
}

function renderPosts() {
  const visiblePosts = activeCategory === "all" ? posts : posts.filter((post) => post.category === activeCategory);
  if (!visiblePosts.length) {
    postList.innerHTML = `<div class="empty-board"><div><strong>아직 게시글이 없습니다</strong><p>첫 번째 이야기를 남겨 커뮤니티를 시작해 보세요.</p></div></div>`;
    return;
  }
  postList.replaceChildren(...visiblePosts.map((post) => {
    const article = document.createElement("article");
    article.className = "post-item";
    const category = document.createElement("span");
    category.className = "post-category";
    category.textContent = categories[post.category] || "자유";
    const title = document.createElement("strong");
    title.textContent = post.title;
    const preview = document.createElement("p");
    preview.textContent = post.body;
    const meta = document.createElement("small");
    meta.textContent = `${displayName(post)} · ${formatDate(post.createdAt)}`;
    article.append(category, title, preview, meta);
    article.tabIndex = 0;
    article.setAttribute("role", "button");
    article.setAttribute("aria-label", `${post.title} 게시글 보기`);
    article.addEventListener("click", () => openDetail(post));
    article.addEventListener("keydown", (event) => { if (event.key === "Enter") openDetail(post); });
    return article;
  }));
}

function setMessage(text, success = false) {
  postMessage.textContent = text;
  postMessage.classList.toggle("success", success);
}

document.querySelectorAll("[data-category]").forEach((tab) => {
  tab.addEventListener("click", () => {
    activeCategory = tab.dataset.category;
    document.querySelectorAll("[data-category]").forEach((item) => {
      const selected = item === tab;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-selected", String(selected));
    });
    renderPosts();
  });
});

writeButton.addEventListener("click", () => {
  if (!currentUser) {
    sessionStorage.setItem("alabwa-return", "community");
    location.href = "../index.html#login";
    return;
  }
  togglePostModal(true);
});

document.getElementById("postModalClose").addEventListener("click", () => togglePostModal(false));
postModal.addEventListener("click", (event) => { if (event.target === postModal) togglePostModal(false); });
document.getElementById("detailModalClose").addEventListener("click", closeDetail);
detailModal.addEventListener("click", (event) => { if (event.target === detailModal) closeDetail(); });
document.getElementById("deletePostButton").addEventListener("click", async () => {
  if (!selectedPost || currentUser?.uid !== selectedPost.authorId) return;
  if (!confirm("게시글을 삭제할까요? 댓글은 함께 삭제되지 않습니다.")) return;
  try {
    await deleteDoc(doc(db, "posts", selectedPost.id));
    closeDetail();
  } catch { setCommentMessage("게시글 삭제 중 오류가 발생했습니다."); }
});

postForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser || !db) return setMessage("로그인 후 이용할 수 있습니다.");
  const submit = postForm.querySelector("button[type=submit]");
  submit.disabled = true;
  setMessage("등록 중입니다.");
  try {
    await addDoc(collection(db, "posts"), {
      authorId: currentUser.uid,
      authorName: currentUser.displayName || "학생",
      category: document.getElementById("postCategory").value,
      title: document.getElementById("postTitle").value.trim(),
      body: document.getElementById("postBody").value.trim(),
      isAnonymous: document.getElementById("postAnonymous").checked,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    postForm.reset();
    setMessage("게시글을 등록했습니다.", true);
    setTimeout(() => togglePostModal(false), 450);
  } catch (error) {
    setMessage(error.code === "permission-denied" ? "Firestore 규칙을 확인해주세요." : "등록 중 오류가 발생했습니다.");
  } finally {
    submit.disabled = false;
  }
});

document.getElementById("commentForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser) {
    sessionStorage.setItem("alabwa-return", "community");
    location.href = "../index.html#login";
    return;
  }
  if (!selectedPost) return;
  const input = document.getElementById("commentBody");
  const submit = event.currentTarget.querySelector("button");
  submit.disabled = true;
  try {
    await addDoc(collection(db, "comments"), {
      postId: selectedPost.id,
      authorId: currentUser.uid,
      authorName: currentUser.displayName || "학생",
      isAnonymous: document.getElementById("commentAnonymous").checked,
      body: input.value.trim(),
      createdAt: serverTimestamp()
    });
    input.value = "";
    document.getElementById("commentAnonymous").checked = false;
    setCommentMessage("댓글을 등록했습니다.", true);
  } catch (error) {
    setCommentMessage(error.code === "permission-denied" ? "Firestore 규칙을 확인해주세요." : "등록 중 오류가 발생했습니다.");
  } finally {
    submit.disabled = false;
  }
});

if (!configured || !db) {
  postList.innerHTML = `<div class="empty-board"><div><strong>Firebase 연결이 필요합니다</strong><p>관리자가 Firebase 설정을 완료하면 게시글을 볼 수 있습니다.</p></div></div>`;
} else {
  onAuthStateChanged(auth, (user) => { currentUser = user; });
  onSnapshot(query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(50)), (snapshot) => {
    posts = snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
    renderPosts();
  }, () => {
    postList.innerHTML = `<div class="empty-board"><div><strong>게시글을 불러올 수 없습니다</strong><p>Firestore 보안 규칙을 확인해주세요.</p></div></div>`;
  });
}
