// 取得頁面元素
function el(id) {
    return document.getElementById(id);
}

const PRESET_AVATARS = ["🙂", "🐶", "🐱", "🐻", "🦊", "🐸", "🐧", "🍓"];
const MAGNET_EMOJIS = ["🧲", "⭐", "🍓", "🥛", "🍀", "💛", "🧸", "🍡"];
const FOOD_CATEGORIES = {
    produce: "蔬果",
    meat: "肉類海鮮",
    dairy: "乳製品／蛋",
    drink: "飲料／酒水",
    condiment: "醬料／乾貨",
    other: "其他"
};

let userName = localStorage.getItem("fridgeName") || "";
let userAvatar = localStorage.getItem("fridgeAvatar") || PRESET_AVATARS[0];
let nameAvatars = JSON.parse(localStorage.getItem("fridgeNameAvatars") || "{}");
let noteOffsets = JSON.parse(localStorage.getItem("fridgeNoteOffsets") || "{}");
let magnets = JSON.parse(localStorage.getItem("fridgeMagnets") || "{}");
let notebookCollapsed = localStorage.getItem("fridgeNotebookCollapsed") === "1";
let shoppingCollapsed = localStorage.getItem("fridgeShoppingCollapsed") === "1";
let shoppingItems = JSON.parse(localStorage.getItem("fridgeShoppingList") || "[]");
let searchQuery = "";
let activeCategory = "all";
let activeNoteKey = null;
let pendingMagnetKey = null;

let uid = "";
let opened = false;
let foods = {};
let messages = {};
let database;
el("status").textContent = "正在準備冰箱…";

// 頭像渲染與選擇（存在本機，不改變 Firebase 規則欄位）
function isImageAvatar(val) {
    return typeof val === "string" && val.startsWith("data:image/");
}
function avatarForName(name, isMe) {
    if (isMe) return userAvatar;
    return nameAvatars[name] || PRESET_AVATARS[0];
}
function renderAvatar(target, val) {
    target.textContent = "";
    const v = val || PRESET_AVATARS[0];
    if (isImageAvatar(v)) {
        const img = document.createElement("img");
        img.src = v;
        img.alt = "頭像";
        target.appendChild(img);
    } else {
        target.textContent = v;
    }
}
function renderPresets() {
    const box = el("presetAvatars");
    box.textContent = "";
    PRESET_AVATARS.forEach(function(emo) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "preset-btn" + (!isImageAvatar(userAvatar) && userAvatar === emo ? " selected" : "");
        btn.textContent = emo;
        btn.onclick = function() {
            userAvatar = emo;
            el("avatarFile").value = "";
            renderAvatar(el("loginAvatarPreview"), userAvatar);
            renderPresets();
        };
        box.appendChild(btn);
    });
}
function setAuthorLine(container, prefix, name, avatarVal) {
    container.textContent = "";
    const badge = document.createElement("span");
    badge.className = "avatar-badge";
    renderAvatar(badge, avatarVal);
    const txt = document.createElement("span");
    txt.textContent = prefix + name;
    container.append(badge, txt);
}
el("avatarFile").onchange = function(e) {
    const file = e.target.files && e.target.files[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = function() {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 128;
            const ctx = canvas.getContext("2d");
            const side = Math.min(img.width, img.height);
            ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 128, 128);
            userAvatar = canvas.toDataURL("image/jpeg", 0.72);
            renderAvatar(el("loginAvatarPreview"), userAvatar);
            renderPresets();
        };
        img.src = reader.result;
    };
    reader.readAsDataURL(file);
};
el("clearAvatar").onclick = function() {
    userAvatar = PRESET_AVATARS[0];
    el("avatarFile").value = "";
    renderAvatar(el("loginAvatarPreview"), userAvatar);
    renderPresets();
};
renderAvatar(el("loginAvatarPreview"), userAvatar);
renderPresets();

// 登入和改名
function showBoard() {
    el("login").hidden = true;
    el("notes").hidden = false;
    el("magnetLayer").hidden = false;
    el("rename").hidden = false;
    el("rename").textContent = userName + " · 修改名字";
    el("actions").hidden = false;
    if (userName) {
        nameAvatars[userName] = userAvatar;
        localStorage.setItem("fridgeNameAvatars", JSON.stringify(nameAvatars));
    }
    if (!Object.keys(magnets).length) {
        magnets = {
            m1: { emoji: "🍓", xPct: 18, yPct: 10 },
            m2: { emoji: "🥛", xPct: 82, yPct: 14 },
            m3: { emoji: "⭐", xPct: 52, yPct: 8 }
        };
        localStorage.setItem("fridgeMagnets", JSON.stringify(magnets));
    }
    switchView();
}
function switchView() {
    const main = document.querySelector("main");
    if (main) main.classList.toggle("is-open", opened);

    el("outside").hidden = false;
    el("inside").hidden = false;
    el("addMagnet").hidden = opened;
    el("toggle").textContent = opened ? "關閉冰箱" : "打開冰箱";
    el("add").textContent = opened ? "＋ 新增食物" : "＋ 新增留言";

    if (opened) {
        renderCategoryFilters();
        drawFoods();
    } else {
        drawNotes();
        drawMagnets();
        drawExpiryNotebook();
    }
}
if (userName) showBoard();
el("login").onsubmit = function(event) {
    event.preventDefault();
    let name = el("nickname").value.trim();
    if (!name) return alert("請輸入名字");
    userName = name;
    localStorage.setItem("fridgeName", name);
    localStorage.setItem("fridgeAvatar", userAvatar);
    showBoard();
};
el("rename").onclick = function() {
    opened = false;
    const main = document.querySelector("main");
    if (main) main.classList.remove("is-open");

    el("notes").hidden = el("magnetLayer").hidden = el("actions").hidden = el("rename").hidden = true;
    el("outside").hidden = el("login").hidden = el("back").hidden = false;
    el("nickname").value = userName;
    el("avatarFile").value = "";
    renderAvatar(el("loginAvatarPreview"), userAvatar);
    renderPresets();
    el("nickname").focus();
};
el("back").onclick = showBoard;
el("toggle").onclick = function() {
    opened = !opened;
    switchView();
};

// 食物分類篩選按鈕
function renderCategoryFilters() {
    const box = el("categoryFilters");
    if (!box) return;
    box.textContent = "";

    const options = [["all", "全部"], ...Object.entries(FOOD_CATEGORIES)];
    options.forEach(function([key, label]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "category-btn" + (activeCategory === key ? " active" : "");
        btn.textContent = label;
        btn.onclick = function() {
            activeCategory = key;
            renderCategoryFilters();
            drawFoods();
        };
        box.appendChild(btn);
    });
}
renderCategoryFilters();

// 搜尋食物與一鍵清除
function updateSearchUI(matched, total) {
    const clearBtn = el("clearSearch");
    const meta = el("searchMeta");
    const isFiltering = Boolean(searchQuery) || activeCategory !== "all";
    if (clearBtn) clearBtn.hidden = !searchQuery;
    if (meta) {
        meta.hidden = !isFiltering;
        if (!isFiltering) {
            meta.textContent = "";
        } else {
            const catText = activeCategory !== "all" ? "分類「" + FOOD_CATEGORIES[activeCategory] + "」" : "";
            const qText = searchQuery ? "「" + searchQuery + "」" : "";
            const sep = catText && qText ? "＋" : "";
            meta.textContent = `找到 ${matched} / ${total} 筆符合${catText}${sep}${qText}的食物`;
        }
    }
}
el("searchFood").oninput = function(e) {
    searchQuery = e.target.value.trim().toLowerCase();
    drawFoods();
};
el("clearSearch")?.addEventListener("click", function() {
    searchQuery = "";
    el("searchFood").value = "";
    el("searchFood").focus();
    drawFoods();
});

// 貼磁鐵（無限個，僅外門顯示按鈕）
el("addMagnet").onclick = function() {
    const id = "m_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    magnets[id] = {
        emoji: MAGNET_EMOJIS[Math.floor(Math.random() * MAGNET_EMOJIS.length)],
        xPct: 12 + Math.random() * 76,
        yPct: 8 + Math.random() * 78
    };
    localStorage.setItem("fridgeMagnets", JSON.stringify(magnets));
    drawMagnets();
};
el("magnetRemoveCancel").onclick = function() {
    pendingMagnetKey = null;
    el("magnetModal").close();
};
el("magnetRemoveConfirm").onclick = function() {
    if (!pendingMagnetKey) return;
    delete magnets[pendingMagnetKey];
    pendingMagnetKey = null;
    localStorage.setItem("fridgeMagnets", JSON.stringify(magnets));
    el("magnetModal").close();
    drawMagnets();
};

// 滑鼠直接拖曳（依初始游標與元素中心差值移動，不跳動）
function attachDrag(elem, container, rot, onDrop, onClick) {
    let moved = false, startX = 0, startY = 0, offsetX = 0, offsetY = 0;
    let finalX = null, finalY = null;

    elem.onpointerdown = function(e) {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        const r = elem.getBoundingClientRect();
        offsetX = e.clientX - (r.left + r.width / 2);
        offsetY = e.clientY - (r.top + r.height / 2);
        finalX = finalY = null;
        elem.setPointerCapture(e.pointerId);
        elem.classList.add("dragging");
    };
    elem.onpointermove = function(e) {
        if (!elem.classList.contains("dragging")) return;
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > 4) moved = true;
        const cr = container.getBoundingClientRect();
        const cx = Math.max(cr.left + 20, Math.min(cr.right - 20, e.clientX - offsetX));
        const cy = Math.max(cr.top + 20, Math.min(cr.bottom - 20, e.clientY - offsetY));
        finalX = ((cx - cr.left) / cr.width) * 100;
        finalY = ((cy - cr.top) / cr.height) * 100;
        elem.style.left = finalX + "%";
        elem.style.top = finalY + "%";
        elem.style.transform = `translate3d(-50%, -50%, 0) rotate(${rot}deg)`;
    };
    function finish() {
        if (!elem.classList.contains("dragging")) return;
        elem.classList.remove("dragging");
        if (!moved && onClick) { onClick(); return; }
        if (finalX !== null && finalY !== null) onDrop(finalX, finalY);
    }
    elem.onpointerup = finish;
    elem.onpointercancel = finish;
}

// 新增表單
el("add").onclick = function() {
    el("editor").reset();
    el("foodFields").hidden = !opened;
    el("messageFields").hidden = opened;
    el("food").disabled = el("category").disabled = el("qty").disabled = el("expiry").disabled = !opened;
    el("message").disabled = opened;
    el("heading").textContent = opened ? "新增食物" : "新增留言";
    setAuthorLine(el("author"), opened ? "購買者：" : "留言者：", userName, userAvatar);
    el("save").textContent = opened ? "確認新增" : "發布";
    el("popup").showModal();
};
el("cancel").onclick = function() { el("popup").close(); };
el("editor").onsubmit = async function(event) {
    event.preventDefault();
    let data;
    if (opened) {
        let name = el("food").value.trim();
        let category = el("category").value;
        if (!FOOD_CATEGORIES[category]) category = "other";
        let count = Number(el("qty").value);
        let date = el("expiry").value;
        if (!name || !Number.isInteger(count) || count < 1 || !date) return alert("請完整填寫食物資料");
        data = {name:name, category:category, buyer:userName, count:count, date:date};
    } else {
        let content = el("message").value.trim();
        if (!content) return alert("請輸入留言");
        data = {author:userName, content:content, color:el("color").value, uid:uid, time:Date.now()};
    }
    el("save").disabled = true;
    try {
        await database.add(opened ? "foods" : "messages", data);
        el("popup").close();
    } catch (error) {
        showError(error);
    }
    el("save").disabled = false;
};
function showError(error) {
    console.error(error);
    alert("操作失敗，請檢查網路及 Firebase 權限。");
}

// 迷你便利貼（可拖曳存位置＋點開看詳情/刪除）
function append(box, tag, text) {
    let item = document.createElement(tag);
    item.textContent = text;
    box.appendChild(item);
    return item;
}
function drawNotes() {
    let board = el("notes");
    board.textContent = "";
    let keys = Object.keys(messages).reverse();
    if (!keys.length) {
        append(board, "p", "還沒有留言，貼上第一張便利貼吧！").className = "empty-notes";
        return;
    }
    keys.forEach(function(key, idx) {
        let note = messages[key];
        let card = document.createElement("div");
        card.className = "sticky-mini " + (note.color || "yellow");
        const pos = noteOffsets[key] || {
            xPct: 18 + ((idx * 23) % 64),
            yPct: 24 + ((idx * 19) % 52)
        };
        const rot = idx % 2 === 0 ? -3 : 3;
        card.style.left = pos.xPct + "%";
        card.style.top = pos.yPct + "%";
        card.style.transform = `translate3d(-50%, -50%, 0) rotate(${rot}deg)`;

        let topRow = document.createElement("div");
        topRow.className = "sticky-top";
        let av = document.createElement("span");
        av.className = "avatar-badge";
        renderAvatar(av, avatarForName(note.author, note.uid === uid));
        let au = document.createElement("span");
        au.className = "sticky-author";
        au.textContent = note.author;
        topRow.append(av, au);

        let pv = document.createElement("div");
        pv.className = "sticky-preview";
        pv.textContent = note.content;
        card.append(topRow, pv);

        attachDrag(
            card,
            board,
            rot,
            function(nx, ny) {
                noteOffsets[key] = { xPct: nx, yPct: ny };
                localStorage.setItem("fridgeNoteOffsets", JSON.stringify(noteOffsets));
            },
            function() { openNoteModal(key); }
        );
        board.appendChild(card);
    });
}
function openNoteModal(key) {
    let note = messages[key];
    if (!note) return;
    activeNoteKey = key;
    el("noteModalCard").className = "note-modal-card " + (note.color || "yellow");
    renderAvatar(el("noteModalAvatar"), avatarForName(note.author, note.uid === uid));
    el("noteModalAuthor").textContent = note.author;
    let d = new Date(note.time);
    el("noteModalTime").textContent = (d.getMonth() + 1) + "/" + d.getDate() + " " + d.toTimeString().slice(0, 5);
    el("noteModalContent").textContent = note.content;
    el("noteModalDelete").hidden = (note.uid !== uid);
    el("noteModal").showModal();
}
el("noteModalClose").onclick = function() { el("noteModal").close(); };
el("noteModalDelete").onclick = function() {
    if (!activeNoteKey) return;
    const key = activeNoteKey;
    database.remove("messages", key).then(function() {
        delete noteOffsets[key];
        localStorage.setItem("fridgeNoteOffsets", JSON.stringify(noteOffsets));
        el("noteModal").close();
    }).catch(showError);
};

// 磁鐵繪製
function drawMagnets() {
    let layer = el("magnetLayer");
    layer.textContent = "";
    Object.entries(magnets).forEach(function([key, m]) {
        let btn = document.createElement("button");
        btn.type = "button";
        btn.className = "magnet-item";
        btn.textContent = m.emoji || "🧲";
        btn.style.left = (m.xPct ?? 50) + "%";
        btn.style.top = (m.yPct ?? 12) + "%";
        btn.style.transform = "translate3d(-50%, -50%, 0)";

        attachDrag(
            btn,
            el("outside"),
            0,
            function(nx, ny) {
                magnets[key].xPct = nx;
                magnets[key].yPct = ny;
                localStorage.setItem("fridgeMagnets", JSON.stringify(magnets));
            },
            function() {
                pendingMagnetKey = key;
                el("magnetModalIcon").textContent = m.emoji || "🧲";
                el("magnetModal").showModal();
            }
        );
        layer.appendChild(btn);
    });
}

// 食物列表（分類、搜尋、依到期日排序、即期分色、頭像顯示）
function drawFoods() {
    let list = el("foodList");
    list.textContent = "";
    let now = new Date();
    let today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

    let entries = Object.entries(foods).map(function([key, food]) {
        let days = (Date.parse(food.date) - today) / 86400000;
        let category = FOOD_CATEGORIES[food.category] ? food.category : "other";
        return { key: key, ...food, category: category, days: days };
    });

    const totalCount = entries.length;

    if (activeCategory !== "all") {
        entries = entries.filter(function(f) {
            return f.category === activeCategory;
        });
    }

    if (searchQuery) {
        entries = entries.filter(function(f) {
            const catLabel = FOOD_CATEGORIES[f.category] || "";
            return (f.name + " " + f.buyer + " " + catLabel).toLowerCase().includes(searchQuery);
        });
    }

    updateSearchUI(entries.length, totalCount);

    // 依照過期順序排列（最急／已過期排最前面）
    entries.sort(function(a, b) {
        return a.days - b.days;
    });

    if (!entries.length) {
        const emptyMsg = (searchQuery || activeCategory !== "all") ? "找不到符合篩選條件的食物" : "冰箱裡還沒有食物";
        append(list, "div", emptyMsg).className = "food-meta";
        drawExpiryNotebook();
        return;
    }

    entries.forEach(function(f, idx) {
        let card = document.createElement("div");
        card.className = "food-card" + (f.days <= 0 ? " late" : f.days <= 3 ? " soon" : "");
        card.style.animationDelay = Math.min(idx * 35, 220) + "ms";

        let main = document.createElement("div");
        main.className = "food-main";
        let av = document.createElement("span");
        av.className = "avatar-badge";
        renderAvatar(av, avatarForName(f.buyer, f.buyer === userName));
        main.appendChild(av);

        let info = document.createElement("div");
        let title = document.createElement("strong");
        title.textContent = f.name;
        info.appendChild(title);

        let catBadge = document.createElement("span");
        catBadge.className = "badge cat-" + f.category;
        catBadge.textContent = FOOD_CATEGORIES[f.category] || "其他";
        info.appendChild(catBadge);

        let ownerBadge = document.createElement("span");
        ownerBadge.className = "badge owner";
        ownerBadge.textContent = f.buyer;
        info.appendChild(ownerBadge);

        let hint = f.days < 0 ? "已過期" : f.days === 0 ? "今天到期" : f.days === 1 ? "明天到期" : f.days <= 3 ? "剩 " + f.days + " 天" : "新鮮";
        let dateBadge = document.createElement("span");
        dateBadge.className = "badge " + (f.days <= 0 ? "late" : f.days <= 3 ? "soon" : "owner");
        dateBadge.textContent = f.date + " · " + hint;
        info.appendChild(dateBadge);

        let meta = document.createElement("div");
        meta.className = "food-meta";
        meta.textContent = "剩餘數量：" + f.count;
        info.appendChild(meta);
        main.appendChild(info);

        let actions = document.createElement("div");
        actions.className = "food-actions";
        append(actions, "button", "－1").onclick = function() {
            database.less(f.key).catch(showError);
        };
        append(actions, "button", "刪除").onclick = function() {
            if (confirm("確定要刪除這項食物嗎？")) database.remove("foods", f.key).catch(showError);
        };

        card.append(main, actions);
        list.appendChild(card);
    });

    drawExpiryNotebook();
}

// 右側筆記本風格即期清單
function syncNotebookCollapse() {
    const book = el("expiringNotebook");
    const btn = el("toggleNotebook");
    if (!book || !btn) return;
    book.classList.toggle("collapsed", notebookCollapsed);
    btn.textContent = notebookCollapsed ? "展開" : "收合";
}
el("toggleNotebook")?.addEventListener("click", function() {
    notebookCollapsed = !notebookCollapsed;
    localStorage.setItem("fridgeNotebookCollapsed", notebookCollapsed ? "1" : "0");
    syncNotebookCollapse();
});
el("openInsideFromNotebook")?.addEventListener("click", function() {
    if (!opened) {
        opened = true;
        switchView();
    }
    el("inside")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
});
syncNotebookCollapse();

function drawExpiryNotebook() {
    const box = el("expiryList");
    const countBadge = el("expiryCount");
    if (!box || !countBadge) return;

    const now = new Date();
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

    const urgent = Object.entries(foods)
        .map(function([key, food]) {
            const days = (Date.parse(food.date) - today) / 86400000;
            const category = FOOD_CATEGORIES[food.category] ? food.category : "other";
            return { key: key, ...food, category: category, days: days };
        })
        .filter(function(f) { return f.days <= 3; })
        .sort(function(a, b) { return a.days - b.days; });

    countBadge.textContent = String(urgent.length);
    box.textContent = "";

    if (!urgent.length) {
        append(box, "div", "目前沒有 3 天內到期的食材，冰箱很新鮮！").className = "expiry-empty";
        return;
    }

    urgent.forEach(function(f) {
        const row = document.createElement("div");
        row.className = "expiry-item" + (f.days <= 0 ? " late" : "");

        const info = document.createElement("div");
        const title = document.createElement("div");
        title.className = "expiry-item-title";
        title.textContent = f.name + " ×" + f.count;

        const hint = f.days < 0 ? "已過期" : f.days === 0 ? "今天到期" : f.days === 1 ? "明天到期" : "剩 " + f.days + " 天";
        const meta = document.createElement("div");
        meta.className = "expiry-item-meta";
        meta.textContent = (FOOD_CATEGORIES[f.category] || "其他") + " · " + f.date + " · " + hint + " · " + f.buyer;

        info.append(title, meta);

        const minusBtn = document.createElement("button");
        minusBtn.type = "button";
        minusBtn.className = "expiry-minus";
        minusBtn.textContent = "－1";
        minusBtn.onclick = function() {
            if (!database || !database.less) return;
            database.less(f.key).catch(showError);
        };

        row.append(info, minusBtn);
        box.appendChild(row);
    });
}

// 右側筆記本風格購物清單（存在本機 localStorage，免改 Firebase 規則）
function saveShoppingList() {
    localStorage.setItem("fridgeShoppingList", JSON.stringify(shoppingItems));
}
function syncShoppingCollapse() {
    const book = el("shoppingNotebook");
    const btn = el("toggleShopping");
    if (!book || !btn) return;
    book.classList.toggle("collapsed", shoppingCollapsed);
    btn.textContent = shoppingCollapsed ? "展開" : "收合";
}
function drawShoppingList() {
    const box = el("shoppingList");
    const countBadge = el("shoppingCount");
    const clearBtn = el("clearDoneShopping");
    if (!box || !countBadge) return;

    const pendingCount = shoppingItems.filter(function(item) { return !item.done; }).length;
    const doneCount = shoppingItems.length - pendingCount;
    countBadge.textContent = String(pendingCount);
    if (clearBtn) clearBtn.disabled = doneCount === 0;
    box.textContent = "";

    if (!shoppingItems.length) {
        append(box, "div", "購物清單是空的，想到要買什麼就記下來吧！").className = "expiry-empty";
        return;
    }

    shoppingItems.forEach(function(item, idx) {
        const row = document.createElement("div");
        row.className = "shopping-item" + (item.done ? " done" : "");

        const label = document.createElement("label");
        label.className = "shopping-check";

        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = !!item.done;
        cb.onchange = function() {
            shoppingItems[idx].done = cb.checked;
            saveShoppingList();
            drawShoppingList();
        };

        const text = document.createElement("span");
        text.className = "shopping-text";
        text.textContent = item.text;

        label.append(cb, text);

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "shopping-del";
        delBtn.setAttribute("aria-label", "刪除");
        delBtn.textContent = "×";
        delBtn.onclick = function() {
            shoppingItems.splice(idx, 1);
            saveShoppingList();
            drawShoppingList();
        };

        row.append(label, delBtn);
        box.appendChild(row);
    });
}
el("shoppingForm")?.addEventListener("submit", function(e) {
    e.preventDefault();
    const input = el("shoppingInput");
    const text = input.value.trim();
    if (!text) return;
    shoppingItems.push({ text: text, done: false });
    saveShoppingList();
    input.value = "";
    drawShoppingList();
});
el("clearDoneShopping")?.addEventListener("click", function() {
    shoppingItems = shoppingItems.filter(function(item) { return !item.done; });
    saveShoppingList();
    drawShoppingList();
});
el("toggleShopping")?.addEventListener("click", function() {
    shoppingCollapsed = !shoppingCollapsed;
    localStorage.setItem("fridgeShoppingCollapsed", shoppingCollapsed ? "1" : "0");
    syncShoppingCollapse();
});
syncShoppingCollapse();
drawShoppingList();

setInterval(drawFoods, 60000);
el("add").disabled = true;
