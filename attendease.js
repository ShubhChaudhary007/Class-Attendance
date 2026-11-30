(function () {
  "use strict";

  // ---------- State ----------
  // Each student: { id, name, status }  ->  status: "present" | "absent" | "none"
  var STORAGE_KEY = "attendease.students.v1";
  var students = [];
  var activeFilter = "all";
  var searchText = "";

  // ---------- Element references ----------
  var $ = function (id) { return document.getElementById(id); };

  var form = $("addForm");
  var nameInput = $("studentName");
  var formError = $("formError");
  var listEl = $("studentList");
  var emptyState = $("emptyState");
  var emptyTitle = $("emptyTitle");
  var emptyText = $("emptyText");
  var searchInput = $("searchInput");

  var totalCountEl = $("totalCount");
  var presentCountEl = $("presentCount");
  var absentCountEl = $("absentCount");
  var pendingCountEl = $("pendingCount");

  var ringFg = $("ringFg");
  var ratePercent = $("ratePercent");
  var rateNote = $("rateNote");
  var RING_LENGTH = 2 * Math.PI * 52;

  // ---------- Storage ----------
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(students)); } catch (e) {}
  }

  function load() {
    try {
      var data = localStorage.getItem(STORAGE_KEY);
      if (data) students = JSON.parse(data);
    } catch (e) {
      students = [];
    }
  }

  // ---------- Small helpers ----------
  function make(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function initials(name) {
    var parts = name.trim().split(/\s+/);
    var first = parts[0].charAt(0);
    var last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : "";
    return (first + last).toUpperCase();
  }

  function avatarColor(name) {
    var hash = 0;
    for (var i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    var hue = Math.abs(hash) % 360;
    return "linear-gradient(135deg, hsl(" + hue + ",70%,55%), hsl(" + ((hue + 40) % 360) + ",70%,45%))";
  }

  function statusLabel(status) {
    if (status === "present") return "Present";
    if (status === "absent") return "Absent";
    return "Not marked";
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  // ---------- Toast ----------
  function toast(message, actionLabel, actionFn) {
    var area = $("toastArea");
    var t = make("div", "toast");
    t.appendChild(make("span", "", message));

    if (actionLabel) {
      var b = make("button", "", actionLabel);
      b.type = "button";
      b.addEventListener("click", function () {
        actionFn();
        t.remove();
      });
      t.appendChild(b);
    }

    area.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 4500);
  }

  // ---------- Actions ----------
  function addStudent(name) {
    var clean = name.trim().replace(/\s+/g, " ");

    if (clean === "") {
      formError.textContent = "Please enter a student name.";
      return;
    }

    var exists = students.some(function (s) {
      return s.name.toLowerCase() === clean.toLowerCase();
    });
    if (exists) {
      formError.textContent = clean + " is already in the roster.";
      return;
    }

    students.push({
      id: Date.now() + "-" + Math.random().toString(16).slice(2, 6),
      name: clean,
      status: "none"
    });

    formError.textContent = "";
    nameInput.value = "";
    nameInput.focus();
    render();
    toast(clean + " added to the roster");
  }

  function setStatus(id, status) {
    var s = students.find(function (x) { return x.id === id; });
    if (!s) return;
    // clicking the active button again clears the status
    s.status = s.status === status ? "none" : status;
    render();
  }

  function removeStudent(id) {
    var index = students.findIndex(function (x) { return x.id === id; });
    if (index === -1) return;

    var removed = students.splice(index, 1)[0];
    render();

    toast(removed.name + " removed", "Undo", function () {
      students.splice(index, 0, removed);
      render();
    });
  }

  function markAllPresent() {
    if (students.length === 0) {
      toast("Add some students first");
      return;
    }
    students.forEach(function (s) { s.status = "present"; });
    render();
    toast("Everyone marked present");
  }

  function resetAll() {
    if (students.length === 0) return;
    students.forEach(function (s) { s.status = "none"; });
    render();
    toast("Attendance reset");
  }

  function exportCSV() {
    if (students.length === 0) {
      toast("Nothing to export yet");
      return;
    }

    var rows = ["Roll No,Name,Status"];
    students.forEach(function (s, i) {
      var safeName = '"' + s.name.replace(/"/g, '""') + '"';
      rows.push(pad(i + 1) + "," + safeName + "," + statusLabel(s.status));
    });

    var blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "attendance-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ---------- Rendering ----------
  function updateCounts() {
    var total = students.length;
    var present = students.filter(function (s) { return s.status === "present"; }).length;
    var absent = students.filter(function (s) { return s.status === "absent"; }).length;
    var pending = total - present - absent;

    totalCountEl.textContent = total;
    presentCountEl.textContent = present;
    absentCountEl.textContent = absent;
    pendingCountEl.textContent = pending;

    $("chipAll").textContent = total;
    $("chipPresent").textContent = present;
    $("chipAbsent").textContent = absent;
    $("chipNone").textContent = pending;

    // attendance rate ring
    var rate = total === 0 ? 0 : Math.round((present / total) * 100);
    ratePercent.textContent = rate + "%";
    ringFg.style.strokeDashoffset = RING_LENGTH * (1 - rate / 100);

    if (total === 0) {
      rateNote.textContent = "Add students to see the rate.";
    } else if (pending === total) {
      rateNote.textContent = "Mark attendance to see the rate.";
    } else {
      rateNote.textContent = present + " of " + total + " students are present.";
    }
  }

  function buildRow(student, rollNumber) {
    var li = make("li", "student-row");

    var avatar = make("div", "avatar", initials(student.name));
    avatar.style.background = avatarColor(student.name);

    var info = make("div", "student-info");
    info.appendChild(make("div", "student-name", student.name));

    var meta = make("div", "student-meta");
    meta.appendChild(make("span", "", "Roll No. " + pad(rollNumber)));
    meta.appendChild(make("span", "pill " + student.status, statusLabel(student.status)));
    info.appendChild(meta);

    var seg = make("div", "seg");

    var presentBtn = make("button", "seg-btn present" + (student.status === "present" ? " active" : ""), "Present");
    presentBtn.type = "button";
    presentBtn.setAttribute("aria-pressed", student.status === "present");
    presentBtn.addEventListener("click", function () { setStatus(student.id, "present"); });

    var absentBtn = make("button", "seg-btn absent" + (student.status === "absent" ? " active" : ""), "Absent");
    absentBtn.type = "button";
    absentBtn.setAttribute("aria-pressed", student.status === "absent");
    absentBtn.addEventListener("click", function () { setStatus(student.id, "absent"); });

    seg.appendChild(presentBtn);
    seg.appendChild(absentBtn);

    var removeBtn = make("button", "remove-btn");
    removeBtn.type = "button";
    removeBtn.title = "Remove student";
    removeBtn.setAttribute("aria-label", "Remove " + student.name);
    removeBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>' +
      '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
    removeBtn.addEventListener("click", function () { removeStudent(student.id); });

    li.appendChild(avatar);
    li.appendChild(info);
    li.appendChild(seg);
    li.appendChild(removeBtn);
    return li;
  }

  function renderList() {
    listEl.innerHTML = "";
    var shown = 0;
    var q = searchText.trim().toLowerCase();

    students.forEach(function (student, index) {
      var matchesFilter = activeFilter === "all" || student.status === activeFilter;
      var matchesSearch = q === "" || student.name.toLowerCase().indexOf(q) !== -1;

      if (matchesFilter && matchesSearch) {
        listEl.appendChild(buildRow(student, index + 1));
        shown++;
      }
    });

    if (shown === 0) {
      emptyState.style.display = "block";
      if (students.length === 0) {
        emptyTitle.textContent = "No students yet";
        emptyText.textContent = "Add your first student using the box above to start taking attendance.";
      } else {
        emptyTitle.textContent = "No matching students";
        emptyText.textContent = "Try a different filter or search term.";
      }
    } else {
      emptyState.style.display = "none";
    }
  }

  function render() {
    updateCounts();
    renderList();
    save();
  }

  // ---------- Events ----------
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    addStudent(nameInput.value);
  });

  nameInput.addEventListener("input", function () {
    formError.textContent = "";
  });

  searchInput.addEventListener("input", function () {
    searchText = searchInput.value;
    renderList();
  });

  $("chips").addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) return;

    activeFilter = chip.getAttribute("data-filter");
    var all = document.querySelectorAll(".chip");
    for (var i = 0; i < all.length; i++) all[i].classList.remove("active");
    chip.classList.add("active");
    renderList();
  });

  $("markAllPresent").addEventListener("click", markAllPresent);
  $("resetAll").addEventListener("click", resetAll);
  $("exportBtn").addEventListener("click", exportCSV);

  // ---------- Start ----------
  (function init() {
    var now = new Date();
    $("dateChip").textContent = now.toLocaleDateString("en-IN", {
      weekday: "long", day: "numeric", month: "long", year: "numeric"
    });
    $("year").textContent = now.getFullYear();

    var h = now.getHours();
    $("greeting").textContent =
      h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";

    load();
    render();
  })();
})();
