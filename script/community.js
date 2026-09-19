import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, increment, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc, where } from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";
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
let requestedPostHandled = false;
let requestedWriteHandled = false;
let unsubscribeComments = null;
let isAdmin = false;
let editingPostId = null;

const allowedTags = new Set(["P", "DIV", "BR", "B", "STRONG", "I", "EM", "U", "UL", "OL", "LI", "BLOCKQUOTE", "TABLE", "THEAD", "TBODY", "TR", "TH", "TD", "FONT", "SPAN", "IMG"]);
const allowedFonts = new Set(["Arial", "Georgia", "Noto Sans KR", "Courier New"]);

function sanitizeRichHtml(source) {
  const sourceDocument = new DOMParser().parseFromString(source || "", "text/html");
  const outputDocument = document.implementation.createHTMLDocument("");
  function copy(node, parent) {
    if (node.nodeType === Node.TEXT_NODE) { parent.append(outputDocument.createTextNode(node.textContent)); return; }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (!allowedTags.has(node.tagName)) { [...node.childNodes].forEach((child) => copy(child, parent)); return; }
    const clean = outputDocument.createElement(node.tagName.toLowerCase());
    if (["P", "DIV"].includes(node.tagName)) {
      const alignment = node.style.textAlign;
      if (["left", "center", "right"].includes(alignment)) clean.style.textAlign = alignment;
    }
    if (node.tagName === "FONT") {
      const face = node.getAttribute("face")?.replaceAll("'", "");
      const size = node.getAttribute("size");
      if (allowedFonts.has(face)) clean.setAttribute("face", face);
      if (/^[1-7]$/.test(size || "")) clean.setAttribute("size", size);
    }
    if (node.tagName === "SPAN") {
      const font = node.style.fontFamily?.replaceAll("'", "").replaceAll('"', "");
      if (allowedFonts.has(font)) clean.style.fontFamily = font;
    }
    if (node.tagName === "IMG") {
      try {
        const url = new URL(node.getAttribute("src"));
        if (url.protocol !== "https:") return;
        clean.setAttribute("src", url.href);
        clean.setAttribute("alt", (node.getAttribute("alt") || "첨부 이미지").slice(0, 100));
        clean.setAttribute("loading", "lazy");
      } catch { return; }
    }
    [...node.childNodes].forEach((child) => copy(child, clean));
    parent.append(clean);
  }
  [...sourceDocument.body.childNodes].forEach((node) => copy(node, outputDocument.body));
  return outputDocument.body.innerHTML;
}

function plainTextFromHtml(html) {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  return (parsed.body.innerText || parsed.body.textContent || "").trim();
}

function setRichContent(element, post) {
  const html = post.bodyHtml ? sanitizeRichHtml(post.bodyHtml) : "";
  element.classList.toggle("plain-content", !html);
  if (html) element.innerHTML = html;
  else element.textContent = post.body || "";
}

function togglePostModal(opened) {
  postModal.classList.toggle("show", opened);
  postModal.setAttribute("aria-hidden", String(!opened));
  if (opened) document.getElementById("postTitle").focus();
}

function preparePostForm(post = null) {
  editingPostId = post?.id || null;
  savedEditorRange = null;
  document.getElementById("editorFont").value = "inherit";
  document.getElementById("editorSize").value = "3";
  document.getElementById("postModalTitle").textContent = post ? "게시글 수정" : "새 글 작성";
  document.getElementById("postCategory").value = post?.category || "free";
  document.getElementById("postTitle").value = post?.title || "";
  document.getElementById("postAnonymous").checked = Boolean(post?.isAnonymous);
  const editor = document.getElementById("postBody");
  if (post?.bodyHtml) editor.innerHTML = sanitizeRichHtml(post.bodyHtml);
  else editor.textContent = post?.body || "";
  postForm.querySelector("button[type=submit]").textContent = post ? "수정하기" : "등록하기";
  setMessage("");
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
    if (currentUser?.uid === comment.authorId || isAdmin) {
      const actions = document.createElement("div");
      actions.className = "comment-actions";
      if (currentUser?.uid === comment.authorId) {
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "comment-edit";
        edit.textContent = "수정";
        edit.addEventListener("click", () => {
          if (item.querySelector(".comment-edit-form")) return;
          body.hidden = true;
          actions.hidden = true;
          const editForm = document.createElement("form");
          editForm.className = "comment-edit-form";
          const input = document.createElement("textarea");
          input.maxLength = 500;
          input.value = comment.body || "";
          input.setAttribute("aria-label", "댓글 수정 내용");
          const formActions = document.createElement("div");
          const cancel = document.createElement("button"); cancel.type = "button"; cancel.textContent = "취소";
          const save = document.createElement("button"); save.type = "submit"; save.textContent = "저장";
          formActions.append(cancel, save); editForm.append(input, formActions); item.append(editForm);
          cancel.addEventListener("click", () => { editForm.remove(); body.hidden = false; actions.hidden = false; });
          editForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const nextBody = input.value.trim();
            if (!nextBody) return setCommentMessage("댓글 내용을 입력해주세요.");
            save.disabled = true;
            try {
              await updateDoc(doc(db, "comments", comment.id), { body: nextBody, updatedAt: serverTimestamp() });
              setCommentMessage("댓글을 수정했습니다.", true);
            } catch {
              save.disabled = false;
              setCommentMessage("댓글 수정 중 오류가 발생했습니다.");
            }
          });
          input.focus();
        });
        actions.append(edit);
      }
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "comment-delete";
      remove.textContent = isAdmin && currentUser?.uid !== comment.authorId ? "관리자 삭제" : "삭제";
      remove.addEventListener("click", async () => {
        if (!confirm("이 댓글을 삭제할까요?")) return;
        try { await deleteDoc(doc(db, "comments", comment.id)); }
        catch { setCommentMessage("댓글 삭제 중 오류가 발생했습니다."); }
      });
      actions.append(remove);
      item.append(actions);
    }
    return item;
  }));
}

function openDetail(post) {
  selectedPost = post;
  document.getElementById("detailCategory").textContent = categories[post.category] || "자유";
  document.getElementById("detailTitle").textContent = post.title;
  document.getElementById("detailMeta").textContent = `${displayName(post)} · ${formatDate(post.createdAt)} · 조회 ${post.viewCount || 0}`;
  if (currentUser && !sessionStorage.getItem(`alabwa-post-view-${post.id}`)) { sessionStorage.setItem(`alabwa-post-view-${post.id}`, "1"); updateDoc(doc(db, "posts", post.id), { viewCount: increment(1) }).catch(() => {}); }
  setRichContent(document.getElementById("detailBody"), post);
  const canDeletePost = currentUser?.uid === post.authorId || isAdmin;
  document.getElementById("editPostButton").hidden = currentUser?.uid !== post.authorId;
  document.getElementById("deletePostButton").hidden = !canDeletePost;
  document.getElementById("deletePostButton").textContent = isAdmin && currentUser?.uid !== post.authorId ? "관리자 삭제" : "삭제";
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
  const count = document.getElementById("postCount");
  if (count) count.textContent = `게시글 ${visiblePosts.length}`;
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
    preview.textContent = post.body || plainTextFromHtml(post.bodyHtml || "");
    const meta = document.createElement("small");
    meta.textContent = `${displayName(post)} · ${formatDate(post.createdAt)} · 조회 ${post.viewCount || 0}`;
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
    document.getElementById("profileButton")?.click();
    return;
  }
  preparePostForm();
  togglePostModal(true);
});

document.getElementById("postModalClose").addEventListener("click", () => togglePostModal(false));
postModal.addEventListener("click", (event) => { if (event.target === postModal) togglePostModal(false); });
document.getElementById("detailModalClose").addEventListener("click", closeDetail);
detailModal.addEventListener("click", (event) => { if (event.target === detailModal) closeDetail(); });
document.getElementById("editPostButton").addEventListener("click", () => {
  if (!selectedPost || currentUser?.uid !== selectedPost.authorId) return;
  const post = selectedPost;
  closeDetail();
  preparePostForm(post);
  togglePostModal(true);
});
document.getElementById("deletePostButton").addEventListener("click", async () => {
  const ownsPost = currentUser?.uid === selectedPost?.authorId;
  if (!selectedPost || (!ownsPost && !isAdmin)) return;
  const message = isAdmin ? "관리자 권한으로 이 게시글과 댓글을 삭제할까요?" : "게시글을 삭제할까요? 댓글은 함께 삭제되지 않습니다.";
  if (!confirm(message)) return;
  try {
    if (isAdmin) {
      const commentSnapshot = await getDocs(query(collection(db, "comments"), where("postId", "==", selectedPost.id)));
      await Promise.all(commentSnapshot.docs.map((item) => deleteDoc(item.ref)));
    }
    await deleteDoc(doc(db, "posts", selectedPost.id));
    closeDetail();
  } catch { setCommentMessage("게시글 삭제 중 오류가 발생했습니다."); }
});

const richEditor = document.getElementById("postBody");
let savedEditorRange = null;
function saveEditorSelection() {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  if (richEditor.contains(range.commonAncestorContainer)) savedEditorRange = range.cloneRange();
}
function restoreEditorSelection() {
  richEditor.focus();
  if (!savedEditorRange) return;
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(savedEditorRange);
}
richEditor.addEventListener("pointerdown", () => richEditor.focus());
richEditor.addEventListener("keyup", saveEditorSelection);
richEditor.addEventListener("mouseup", saveEditorSelection);
richEditor.addEventListener("input", saveEditorSelection);
document.querySelectorAll(".editor-toolbar button[data-command]").forEach((button) => {
  button.addEventListener("mousedown", (event) => { saveEditorSelection(); event.preventDefault(); });
  button.addEventListener("click", () => {
    richEditor.focus();
    if (button.dataset.command === "insertTable") {
      document.execCommand("insertHTML", false, '<table><tbody><tr><th>항목</th><th>내용</th></tr><tr><td>내용</td><td>내용</td></tr></tbody></table><p><br></p>');
    } else if (button.dataset.command === "insertImage") {
      const url = prompt("이미지 또는 GIF의 직접 HTTPS 링크를 붙여넣으세요.");
      if (!url) return;
      try {
        const parsed = new URL(url.trim());
        if (parsed.protocol !== "https:") throw new Error("not https");
        document.execCommand("insertHTML", false, `<img src="${parsed.href.replaceAll('"', "&quot;")}" alt="첨부 이미지"><p><br></p>`);
      } catch { setMessage("https://로 시작하는 직접 이미지 링크만 사용할 수 있습니다."); }
    } else if (button.dataset.command === "formatBlock") {
      document.execCommand("formatBlock", false, button.dataset.value);
    } else {
      document.execCommand(button.dataset.command, false, null);
    }
  });
});
document.getElementById("editorFont").addEventListener("change", (event) => {
  restoreEditorSelection();
  if (event.target.value !== "inherit") document.execCommand("fontName", false, event.target.value);
  saveEditorSelection();
});
document.getElementById("editorFont").addEventListener("pointerdown", saveEditorSelection);
document.getElementById("editorSize").addEventListener("change", (event) => {
  restoreEditorSelection(); document.execCommand("fontSize", false, event.target.value); saveEditorSelection();
});
document.getElementById("editorSize").addEventListener("pointerdown", saveEditorSelection);

postForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser || !db) return setMessage("로그인 후 이용할 수 있습니다.");
  const bodyHtml = sanitizeRichHtml(richEditor.innerHTML);
  const hasMedia = bodyHtml.includes("<img");
  const body = plainTextFromHtml(bodyHtml) || (hasMedia ? "이미지" : "");
  if (!body) return setMessage("내용을 입력해주세요.");
  if (body.length > 3000) return setMessage("본문은 3,000자 이내로 입력해주세요.");
  const submit = postForm.querySelector("button[type=submit]");
  submit.disabled = true;
  setMessage(editingPostId ? "수정 중입니다." : "등록 중입니다.");
  try {
    const editableFields = {
      category: document.getElementById("postCategory").value,
      title: document.getElementById("postTitle").value.trim(),
      body,
      bodyHtml,
      isAnonymous: document.getElementById("postAnonymous").checked,
      updatedAt: serverTimestamp()
    };
    const wasEditing = Boolean(editingPostId);
    if (wasEditing) {
      await updateDoc(doc(db, "posts", editingPostId), editableFields);
    } else {
      await addDoc(collection(db, "posts"), {
        ...editableFields,
        authorId: currentUser.uid,
        authorName: currentUser.displayName || "학생",
        viewCount: 0,
        createdAt: serverTimestamp()
      });
    }
    postForm.reset();
    richEditor.innerHTML = "";
    editingPostId = null;
    setMessage(wasEditing ? "게시글을 수정했습니다." : "게시글을 등록했습니다.", true);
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
    document.getElementById("profileButton")?.click();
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
  onAuthStateChanged(auth, async (user) => {
    currentUser = user;
    isAdmin = false;
    if (user) {
      try { isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists(); }
      catch { isAdmin = false; }
    }
    renderPosts();
    if (selectedPost) openDetail(selectedPost);
    if (user && location.hash === "#write" && !requestedWriteHandled) {
      requestedWriteHandled = true;
      history.replaceState(null, "", `${location.pathname}${location.search}`);
      preparePostForm();
      togglePostModal(true);
    }
  });
  onSnapshot(query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(50)), (snapshot) => {
    posts = snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
    renderPosts();
    if (!requestedPostHandled) {
      const requestedId = new URLSearchParams(location.search).get("id");
      const requestedPost = requestedId ? posts.find((post) => post.id === requestedId) : null;
      if (requestedPost) {
        requestedPostHandled = true;
        openDetail(requestedPost);
      }
    }
  }, () => {
    postList.innerHTML = `<div class="empty-board"><div><strong>게시글을 불러올 수 없습니다</strong><p>Firestore 보안 규칙을 확인해주세요.</p></div></div>`;
  });
}
