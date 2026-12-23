// Where the app's page cannot start, the page itself says so in plain words (release 0.1,
// step 3). Nothing of the app can say it, since the app is what did not start. So this script
// is the page's own: it is loaded before the app's, and is written in the JavaScript of 2009,
// so that a web view too old for the app still reads it.
//
// A Mac's web view is WebKit, a part of macOS, and it is as old as the system is. Three
// things can go wrong before the app has started, and each is said as what it is:
//   1. the web view lacks something the page needs, or does not understand the app's script:
//      it is too old, and updating macOS brings a newer one;
//   2. a file of the app did not load: the app is damaged, and is put in place again;
//   3. the app's script stopped while starting: the fault is the app's own.
// Once the app has started (`src/main.ts` marks the page), this script says nothing more.
(function () {
  "use strict";

  // What the page needs that came to WebKit last, each with the name it is said by. The app
  // is drawn only where all are there.
  var NEEDED = [
    [
      "Array.prototype.at",
      function () {
        return typeof Array.prototype.at === "function";
      },
    ],
    [
      "String.prototype.replaceAll",
      function () {
        return typeof String.prototype.replaceAll === "function";
      },
    ],
    [
      "ResizeObserver",
      function () {
        return typeof window.ResizeObserver === "function";
      },
    ],
    [
      "queueMicrotask",
      function () {
        return typeof window.queueMicrotask === "function";
      },
    ],
    [
      "the selector :has() of CSS",
      function () {
        return (
          !!window.CSS && typeof CSS.supports === "function" && CSS.supports("selector(:has(a))")
        );
      },
    ],
  ];

  var TOO_OLD = {
    title: "Zemp Desktop cannot draw its window on this Mac",
    body: "The window is drawn by WebKit, the part of macOS that also draws Safari's pages, and the one on this Mac is older than the app needs. Updating macOS brings a newer one.",
  };
  var root = document.documentElement;
  var said = false;

  function started() {
    return root.hasAttribute("data-started");
  }

  function line(tag, text, size, colour) {
    var part = document.createElement(tag);
    part.textContent = text;
    part.style.font = size + " system-ui, -apple-system, sans-serif";
    part.style.margin = "0 0 12px";
    if (colour) {
      part.style.color = colour;
    }
    return part;
  }

  // Say it in the page, once, in the system's own letters: the app's may not have loaded.
  function say(title, body, detail) {
    var app = document.getElementById("app");
    if (said || started() || !app) {
      return;
    }
    said = true;
    root.setAttribute("data-too-old", "");
    var box = document.createElement("main");
    box.setAttribute("role", "alert");
    box.style.margin = "3rem auto";
    box.style.maxWidth = "34rem";
    box.style.padding = "0 1.5rem";
    box.appendChild(line("h1", title, "600 22px/1.25"));
    box.appendChild(line("p", body, "15px/1.5"));
    if (detail) {
      box.appendChild(line("p", detail, "13px/1.5", "GrayText"));
    }
    while (app.firstChild) {
      app.removeChild(app.firstChild);
    }
    app.appendChild(box);
  }

  function there(test) {
    try {
      return test();
    } catch (fault) {
      return false;
    }
  }

  // 1. What the page needs and the web view lacks, found before the app's script is tried.
  var lacking = [];
  for (var i = 0; i < NEEDED.length; i += 1) {
    if (!there(NEEDED[i][1])) {
      lacking.push(NEEDED[i][0]);
    }
  }
  if (lacking.length > 0) {
    say(TOO_OLD.title, TOO_OLD.body, "What this web view lacks: " + lacking.join(", ") + ".");
  }

  window.addEventListener(
    "error",
    function (event) {
      if (started()) {
        return;
      }
      var from = event.target;
      // 2. A file of the app that did not load: the fault is told of the file's own element.
      if (from && from !== window && (from.tagName === "SCRIPT" || from.tagName === "LINK")) {
        var address = String(from.src || from.href || "");
        var file = address.slice(address.lastIndexOf("/") + 1) || "a file";
        say(
          "Zemp Desktop could not start: a part of it is missing",
          "The file " +
            file +
            " of the app did not load. Putting the app in its place again, from the disk image it came in, brings the file back."
        );
        return;
      }
      var fault = event.error;
      var message = String((fault && fault.message) || event.message || "no reason was given");
      // 1, again. A script that is not understood is a script too new for this web view.
      if ((fault && fault.name === "SyntaxError") || /^(Uncaught )?SyntaxError/.test(message)) {
        say(TOO_OLD.title, TOO_OLD.body, "What this web view said of the app's script: " + message);
        return;
      }
      // 3. The app's script stopped while starting.
      say(
        "Zemp Desktop could not start its window",
        "The fault is the app's own, not this Mac's. Closing the window and opening the app again may help.",
        "What stopped it: " + message
      );
    },
    true
  );
})();
