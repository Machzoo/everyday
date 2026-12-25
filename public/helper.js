import { BODY, SITES, TITLE, findPosts, host, isNotPost, path } from "./post.js";

/**
 * 북마크 버튼을 눌렀을 때 게시판 페이지 안에서 실행됩니다.
 * 글쓰기 창이면 제목과 본문을 채우고, 올린 글이면 주소를 들고 홍보 이벤트 페이지로 갑니다.
 * 등록 버튼은 누르지 않습니다.
 *
 * 이 함수는 글자로 바뀌어 북마크에도 들어가므로, 위에서 가져온 이름만 밖에서 쓸 수 있습니다.
 */
export async function help(home) {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const squash = (text) => text.replace(/[\s\u00a0\u200b\ufeff]+/g, "");
  const visible = (node) => {
    const box = node.getBoundingClientRect();
    return box.width > 20 && box.height > 8 && getComputedStyle(node).visibility !== "hidden";
  };

  function show(text, buttons = []) {
    document.getElementById("everyday-helper")?.remove();
    const panel = document.createElement("div");
    panel.id = "everyday-helper";
    panel.style.cssText =
      "all:initial;position:fixed;top:16px;right:16px;z-index:2147483647;max-width:320px;padding:16px;" +
      "border:1px solid #17694a;border-radius:8px;background:#fff;color:#17211d;white-space:pre-line;" +
      "word-break:keep-all;font:15px/1.6 system-ui,'Malgun Gothic',sans-serif;box-shadow:0 4px 20px #0003";
    panel.setAttribute("role", "status");
    panel.append(text);
    const row = document.createElement("div");
    row.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin-top:12px";
    for (const [label, action] of [...buttons, ["닫기", () => panel.remove()]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.style.cssText =
        "all:initial;padding:8px 12px;border:1px solid #17694a;border-radius:6px;color:#17694a;" +
        "font:14px system-ui,'Malgun Gothic',sans-serif;cursor:pointer";
      button.addEventListener("click", () => action(button));
      row.append(button);
    }
    panel.append(row);
    document.documentElement.append(panel);
  }

  const copyButton = (label, text) => [
    label,
    async (button) => {
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = "복사했습니다";
      } catch {
        prompt("아래 글을 복사해 주세요.", text);
      }
    },
  ];

  const site = SITES.find(({ writeUrl }) => host(new URL(writeUrl)) === host(location));
  if (!site) {
    show(`${SITES.map(({ name }) => name).join(", ")}에서 눌러 주세요.`);
    return;
  }

  // 올린 글
  if (findPosts(location.href).found.length) {
    const page = squash(document.title + document.body.innerText);
    const mine = page.includes(squash(TITLE));
    if (mine || confirm("이 글에서 고정된 제목을 찾지 못했습니다. 그래도 이 주소를 저장할까요?")) {
      location.href = `${home}/attendance.html#post=${encodeURIComponent(location.href)}`;
    }
    return;
  }

  // 글쓰기 창
  const write = new URL(site.writeUrl);
  const here = new URL(location.href);
  const sameBoard = here.searchParams.get("bo_table") === write.searchParams.get("bo_table");
  const isWrite = path(here) === path(write) || /\/(write|new|create)$/.test(path(here));
  if (!isWrite || !sameBoard) {
    show("글쓰기 창이나 올린 글에서 눌러 주세요.\n목록이 보이면 방금 올린 글을 연 뒤 다시 누르세요.");
    return;
  }

  // 같은 사이트의 iframe 안에 있는 편집기까지 찾습니다.
  function documents(root = document) {
    const inner = [...root.querySelectorAll("iframe")].flatMap((frame) => {
      try {
        return frame.contentDocument && visible(frame) ? documents(frame.contentDocument) : [];
      } catch {
        return [];
      }
    });
    return [root, ...inner];
  }
  const docs = documents();
  const all = (selector) => docs.flatMap((doc) => [...doc.querySelectorAll(selector)]);
  const area = (node) => node.getBoundingClientRect().width * node.getBoundingClientRect().height;
  const largest = (nodes) => nodes.filter(visible).sort((a, b) => area(b) - area(a))[0];

  // React 같은 화면도 바뀐 값을 알아차리도록 원래 setter로 넣고 이벤트를 보냅니다.
  function setValue(field, value) {
    const view = field.ownerDocument.defaultView;
    const type = field.tagName === "TEXTAREA" ? view.HTMLTextAreaElement : view.HTMLInputElement;
    Object.getOwnPropertyDescriptor(type.prototype, "value").set.call(field, value);
    field.dispatchEvent(new view.Event("input", { bubbles: true }));
    field.dispatchEvent(new view.Event("change", { bubbles: true }));
  }

  const texts = all("input:not([type]), input[type=text]").filter(visible);
  const titleField =
    texts.find((field) => /^(wr_subject|subject|title)$/i.test(field.name || field.id)) ??
    texts.find((field) => /제목/.test(field.placeholder + field.title + (field.labels?.[0]?.innerText ?? "")));

  const html = BODY.split("\n")
    .map((line) => `<p>${line.replace(/ {2,}/g, (gap) => " " + "&nbsp;".repeat(gap.length - 1)) || "<br>"}</p>`)
    .join("");

  // 본문을 넣는 방법들. 각 항목은 [지금 내용 읽기, 넣기]이고 위에서부터 시도합니다.
  const ways = [];
  const attempt = (find) => {
    try {
      const way = find();
      if (way) ways.push(way);
    } catch {
      // 이 편집기를 쓰지 않는 사이트입니다.
    }
  };
  const strip = (markup) => new DOMParser().parseFromString(markup, "text/html").body.textContent;
  const contentName = /^(wr_content|contents?|body)$/i;
  const hiddenArea = all("textarea").find((field) => contentName.test(field.name || field.id));

  // CHEditor(우아미)는 붙여넣기 이벤트를 받으면 실제 붙여넣기를 기다리며 입력을 막을 수 있어, 편집 화면에 바로 넣습니다.
  attempt(() => {
    const body = largest(all("iframe.cheditor-editarea"))?.contentDocument.body;
    return (
      body && [
        () => body.innerText,
        () => {
          body.innerHTML = html;
        },
      ]
    );
  });
  attempt(() => {
    const editor = window.oEditors?.getById?.[hiddenArea.id];
    return editor && [() => strip(editor.getIR()), () => editor.exec("SET_IR", [html])];
  });
  attempt(() => {
    const editors = Object.values(window.CKEDITOR?.instances ?? {});
    const editor = editors.find(({ name }) => contentName.test(name)) ?? editors[0];
    return editor && [() => strip(editor.getData()), () => new Promise((done) => editor.setData(html, done))];
  });
  attempt(() => {
    const editor = document.querySelector(".ck-editor__editable")?.ckeditorInstance;
    return editor && [() => strip(editor.getData()), () => editor.setData(html)];
  });
  attempt(() => {
    const editor = window.tinymce?.activeEditor ?? window.tinymce?.get?.()[0];
    return editor && [() => editor.getContent({ format: "text" }), () => editor.setContent(html)];
  });
  attempt(() => {
    const $ = window.jQuery;
    const target = document.querySelector(".note-editor")?.previousElementSibling;
    if (!$?.fn.summernote || !target) return null;
    return [() => strip($(target).summernote("code")), () => $(target).summernote("code", html)];
  });
  attempt(() => {
    const area = largest(all("textarea").filter((field) => contentName.test(field.name || field.id)));
    return area && [() => area.value, () => setValue(area, BODY)];
  });
  attempt(() => {
    const editable = largest([
      ...all("[contenteditable]:not([contenteditable=false])"),
      ...docs.filter((doc) => doc.designMode === "on").map((doc) => doc.body),
    ]);
    if (!editable) return null;
    const doc = editable.ownerDocument;
    const read = () => editable.innerText;
    return [
      read,
      async () => {
        const selectAll = () => {
          doc.defaultView.focus();
          editable.focus();
          doc.getSelection().selectAllChildren(editable);
        };
        // 편집기가 붙여넣기를 직접 처리하면 결과를 기다리기만 합니다.
        // 그 위에 편집 명령까지 쓰면 편집기의 상태가 깨져 입력이 막힐 수 있습니다.
        selectAll();
        await wait(50);
        const data = new doc.defaultView.DataTransfer();
        data.setData("text/html", html);
        data.setData("text/plain", BODY);
        const untouched = editable.dispatchEvent(
          new doc.defaultView.ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
        );
        if (untouched) doc.execCommand("insertHTML", false, html);
        else await wait(300);
      },
    ];
  });
  attempt(() => {
    const area = largest(all("textarea"));
    return area && [() => area.value, () => setValue(area, BODY)];
  });

  // 무엇을 고쳐야 하는지 알 수 있도록 입력칸의 이름만 모읍니다. 적은 내용은 넣지 않습니다.
  const describe = () =>
    JSON.stringify(
      {
        page: location.host + location.pathname,
        fields: all("input:not([type=hidden]):not([type=password]), textarea, iframe, [contenteditable]").map(
          (node) =>
            [node.tagName, node.type, node.name, node.id, node.className, node.placeholder, visible(node) ? "보임" : "숨김"]
              .filter((part) => typeof part === "string" && part)
              .join(" | "),
        ),
        editors: ["oEditors", "CKEDITOR", "tinymce", "jQuery", "Quill", "toastui"].filter((name) => window[name]),
      },
      null,
      1,
    );

  const differs = (text, wanted) => squash(text) !== "" && squash(text) !== squash(wanted);
  let current = "";
  try {
    current = ways[0]?.[0]() ?? "";
  } catch {
    // 읽지 못하면 빈 것으로 봅니다.
  }
  if (
    (differs(titleField?.value ?? "", TITLE) || differs(current, BODY)) &&
    !confirm("이미 적힌 내용이 있습니다. 고정된 제목과 본문으로 바꿀까요?")
  ) {
    return;
  }

  if (titleField) setValue(titleField, TITLE);
  let bodyDone = false;
  for (const [read, fill] of ways) {
    let before;
    let after;
    try {
      before = squash(read());
      await fill();
      await wait(150);
      after = squash(read());
    } catch {
      continue;
    }
    bodyDone = after === squash(BODY);
    // 내용이 바뀌었는데 다르게 들어갔으면, 다른 방법을 겹쳐 쓰지 않고 멈춥니다.
    if (bodyDone || after !== before) break;
  }
  const titleDone = titleField?.value === TITLE;

  if (titleDone && bodyDone) {
    show("제목과 본문을 채웠습니다.\n확인하고 등록을 직접 누르세요. 올린 글이 열리면 이 북마크를 다시 누르세요.");
    return;
  }
  const missing = [!titleDone && "제목", !bodyDone && "본문"].filter(Boolean).join("과 ");
  show(`${missing}을 자동으로 채우지 못했습니다.\n아래 버튼으로 복사해 직접 붙여 넣어 주세요.`, [
    ...(titleDone ? [] : [copyButton("제목 복사", TITLE)]),
    ...(bodyDone ? [] : [copyButton("본문 복사", BODY)]),
    copyButton("화면 정보 복사", describe()),
  ]);
}

/**
 * 북마크에 넣을 주소를 만듭니다. 누를 때마다 최신 코드를 불러오고,
 * 사이트가 외부 코드를 막으면 북마크를 만들 때 넣어 둔 코드를 씁니다.
 */
export function bookmarklet(home) {
  const embedded = [
    `const TITLE = ${JSON.stringify(TITLE)}, BODY = ${JSON.stringify(BODY)}, SITES = ${JSON.stringify(SITES)};`,
    `const host = ${host}, path = ${path};`,
    isNotPost,
    findPosts,
    help,
  ].join("\n");
  const code = `void import(${JSON.stringify(`${home}/helper.js`)})
    .then((latest) => latest.help, () => { ${embedded}\nreturn help; })
    .then((help) => help(${JSON.stringify(home)}))`;
  return `javascript:${encodeURIComponent(code)}`;
}
