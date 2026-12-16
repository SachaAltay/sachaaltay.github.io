// Timeline of papers: one row per topic, one dot per paper, placed by year.
// Needs data.js and research-timeline-data.js.
function renderResearchTimeline(containerId) {
  var root = document.getElementById(containerId);
  if (!root) return;

  var NS = "http://www.w3.org/2000/svg";
  var DOT = 8;   // dot radius
  var GAP = 19;  // distance between dot centres
  var STAR = "0,-10.4 3,-3.7 10,-3.1 4.6,1.5 6.3,8.5 0,4.6 -6.3,8.5 -4.6,1.5 -10,-3.1 -3,-3.7";  // selected papers
  var narrow;
  var selectedDot = null;
  var openThemes = {};  // themes whose topics are shown, by id

  // === PAPERS ===
  var cards = {};
  RESEARCH_CARDS.forEach(function(c) { cards[c.title] = c; });

  var papers = [];
  function addPapers(list, isPublished) {
    list.forEach(function(p) {
      var card = cards[p.title];
      if (!card) { console.warn("Research timeline: no topic for", p.title); return; }
      if (!card.theme) return;  // deliberately left off
      papers.push({ info: p, theme: card.theme, finding: card.finding, selected: card.selected, published: isPublished });
    });
  }
  addPapers(SITE_DATA.peerReviewed, true);
  addPapers(SITE_DATA.chapters, true);
  addPapers(SITE_DATA.workingPapers, false);

  // Ongoing projects get a title only
  var projects = RESEARCH_PROJECTS.map(function(p) {
    return { info: { title: p.title }, theme: p.theme, ongoing: true };
  });

  var allYears = papers.map(function(p) { return p.info.year; });
  var firstYear = Math.min.apply(null, allYears);
  var lastYear = Math.max.apply(null, allYears);
  var ongoingColumn = lastYear + 1;  // the column after the last year
  projects.forEach(function(p) { p.info.year = ongoingColumn; });
  papers = papers.concat(projects);

  // === PAGE ELEMENTS ===
  root.className = "rtime";
  root.innerHTML =
    "<div class='rtime-stage'></div>" +
    "<div class='rtime-tip' hidden></div>" +
    "<div class='rtime-card' role='dialog' aria-label='Paper' hidden></div>" +
    "<div class='rtime-footer'><span class='rtime-key'><i class='full'></i>Published</span><span class='rtime-key'><i></i>Preprint</span><span class='rtime-key'><svg viewBox='-11 -11 22 21'><polygon points='" + STAR + "' fill='#666'/></svg>My favorites</span></div>";
  var stage = root.querySelector(".rtime-stage");
  var tip = root.querySelector(".rtime-tip");
  var cardBox = root.querySelector(".rtime-card");

  function make(tag, attrs, parent, text) {
    var el = document.createElementNS(NS, tag);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  // === DRAW ===
  function draw() {
    narrow = root.clientWidth < 560;
    var width = narrow ? 360 : 800;
    var left = narrow ? 0 : 212;          // space for the topic names
    var perLine = narrow ? 2 : 3;         // dots side by side within a year
    var step = narrow ? 16 : GAP;
    var labelSpace = narrow ? 24 : 0;     // on phones, names sit above the dots
    var column = (width - left) / (ongoingColumn - firstYear + 1);
    function yearX(year) { return left + (year - firstYear + 0.5) * column; }

    stage.innerHTML = "";
    var svg = make("svg", { role: "group", "aria-label": "Papers by topic and year" }, stage);
    var y = 1;

    RESEARCH_THEMES.forEach(function(t) {
      make("line", { x1: 0, x2: width, y1: y, y2: y }, svg);
      if (t.topics && openThemes[t.id]) {
        // Open: the theme name, then one row per topic on a tinted band
        var band = make("rect", { "class": "rtime-band", x: -12, y: y, width: width + 24, rx: 8, fill: t.color }, svg);
        var top = y;
        drawName(svg, t, y + 23);
        y += 32;
        t.topics.forEach(function(topic) { drawRow(svg, topic, t.color, [topic.id], true); });
        band.setAttribute("height", y - top);
      } else {
        drawRow(svg, t, t.color, t.topics ? t.topics.map(function(topic) { return topic.id; }) : [t.id], false);
      }
    });

    // One row: the name on the left, then the papers of these topics by year
    function drawRow(svg, t, color, ids, isTopic) {
      var byYear = {};
      papers.forEach(function(p) {
        if (ids.indexOf(p.theme) >= 0) (byYear[p.info.year] = byYear[p.info.year] || []).push(p);
      });
      var most = Math.max.apply(null, Object.keys(byYear).map(function(k) { return byYear[k].length; }));
      var rowHeight = labelSpace + Math.max(narrow ? 32 : 42, Math.ceil(most / perLine) * GAP + 16);
      drawName(svg, t, narrow ? y + 18 : y + rowHeight / 2 + (t.detail ? -2 : 5), isTopic);

      var centre = y + labelSpace + (rowHeight - labelSpace) / 2;
      Object.keys(byYear).forEach(function(year) {
        // Stars first, preprints last
        var cell = byYear[year].slice().sort(function(a, b) { return rank(a) - rank(b); });
        var lines = Math.ceil(cell.length / perLine);
        cell.forEach(function(p, i) {
          var line = Math.floor(i / perLine);
          var row = cell.slice(line * perLine, (line + 1) * perLine);
          // Centre the row on the year, with a bit more space next to a star
          var xs = [0];
          for (var k = 1; k < row.length; k++) xs.push(xs[k - 1] + step + (row[k].selected || row[k - 1].selected ? 4 : 0));
          var dotX = yearX(Number(year)) + xs[i % perLine] - xs[xs.length - 1] / 2;
          var dotY = centre + (line - (lines - 1) / 2) * GAP;
          drawDot(svg, p, color, dotX, dotY);
        });
      });
      y += rowHeight;
    }
    function rank(p) { return p.selected ? 0 : p.published ? 1 : 2; }

    make("line", { x1: 0, x2: width, y1: y, y2: y }, svg);
    for (var year = firstYear; year <= lastYear; year++) {
      make("text", { "class": "rtime-year", x: yearX(year), y: y + 20 }, svg, String(year));
    }
    var lastLabel = narrow ? ["In", "progress"] : ["In progress"];
    lastLabel.forEach(function(word, i) {
      make("text", { "class": "rtime-year", x: yearX(ongoingColumn), y: y + 20 + i * 13 }, svg, word);
    });
    svg.setAttribute("viewBox", "0 0 " + width + " " + (y + (narrow ? 40 : 28)));
  }

  function drawName(svg, t, y, isTopic) {
    var parent = svg;
    if (t.topics) {
      // A theme with topics opens and closes like a drop-down menu
      parent = make("g", { "class": "rtime-toggle", tabindex: 0, role: "button", "aria-expanded": !!openThemes[t.id] }, svg);
      make("rect", { x: -6, y: y - 19, width: 160, height: 28, fill: "transparent" }, parent);
      parent.addEventListener("click", toggle);
      parent.addEventListener("keydown", function(e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      });
    }
    var label = make("text", { "class": isTopic ? "rtime-label topic" : "rtime-label", x: 0, y: y }, parent, t.label);
    if (t.detail) {
      // Second half of the name in small grey text: below it, or next to it on phones
      var detail = make("tspan", { "class": "rtime-detail" }, label, (narrow ? " " : "") + t.detail);
      if (!narrow) { detail.setAttribute("x", 0); detail.setAttribute("dy", 16); }
    }
    if (t.topics) {
      make("path", {
        "class": "rtime-chevron", d: "M-4,-2 L0,2.5 L4,-2",
        transform: "translate(" + (label.getBBox().width + 12) + "," + (y - 4.5) + ")" + (openThemes[t.id] ? " rotate(180)" : "")
      }, parent);
    }
    function toggle() {
      openThemes[t.id] = !openThemes[t.id];
      closeCard();
      draw();
      stage.querySelector(".rtime-toggle").focus({ preventScroll: true });
    }
  }

  function drawDot(svg, p, color, x, y) {
    var g = make("g", { "class": "rtime-dot", tabindex: 0, role: "button", "aria-label": p.info.title + (p.selected ? " (my favorites)" : ""), transform: "translate(" + x + "," + y + ")" }, svg);
    make("circle", { r: GAP / 2, fill: "transparent" }, g);
    if (p.selected) make("polygon", {
      "class": "mark star", points: STAR, "stroke-linejoin": "round",
      fill: p.published ? color : "#fff", stroke: color, "stroke-width": 1.5
    }, g);
    else make("circle", {
      "class": p.ongoing ? "mark ongoing" : "mark", r: p.published ? DOT : DOT - 1,
      fill: p.published ? color : "#fff", stroke: color, "stroke-width": p.published ? 0 : (p.ongoing ? 2 : 2.5)
    }, g);
    g.addEventListener("mouseenter", function() { showTip(p, g); });
    g.addEventListener("mouseleave", function() { tip.hidden = true; });
    g.addEventListener("focus", function() { if (g.matches(":focus-visible")) showTip(p, g); });
    g.addEventListener("blur", function() { tip.hidden = true; });
    g.addEventListener("click", function(e) { e.stopPropagation(); openCard(p, color, g); });
    g.addEventListener("keydown", function(e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCard(p, color, g); }
    });
  }

  function showTip(p, g) {
    if (!cardBox.hidden) return;
    tip.textContent = p.info.title;
    tip.hidden = false;
    var dot = g.getBoundingClientRect();
    var box = root.getBoundingClientRect();
    var half = tip.offsetWidth / 2;
    var x = dot.left + dot.width / 2 - box.left;
    tip.style.left = Math.max(half, Math.min(box.width - half, x)) + "px";
    tip.style.top = (dot.top - box.top - 4) + "px";
  }

  // === PAPER CARD ===
  function themeName(id) {
    var name = "";
    RESEARCH_THEMES.forEach(function(t) {
      if (t.id === id) name = t.label;
      (t.topics || []).forEach(function(topic) { if (topic.id === id) name = t.label + " · " + topic.label; });
    });
    return name;
  }
  function openCard(p, color, g) {
    var info = p.info;
    tip.hidden = true;
    selectedDot = g;
    cardBox.innerHTML =
      "<button type='button' class='rtime-close' aria-label='Close'>&times;</button>" +
      "<div class='rtime-card-top'>" +
        (info.thumb ? "<img src='" + info.thumb + "' alt=''>" : "") +
        "<div>" +
          "<div class='rtime-card-theme'><i style='background:" + color + "'></i>" + themeName(p.theme) + "</div>" +
          "<h3>" + info.title + "</h3>" +
          "<div class='rtime-card-meta'>" + (p.ongoing ? "In progress" : info.authors + "<br><em>" + info.journal + "</em>, " + info.year) + "</div>" +
          (p.finding ? "<p class='rtime-card-finding'>" + p.finding + "</p>" : "") +
          (info.url ? "<a class='rtime-card-link' href='" + info.url + "' target='_blank' rel='noopener'>Read the paper</a>" : "") +
        "</div>" +
      "</div>";
    cardBox.hidden = false;
    var close = cardBox.querySelector(".rtime-close");
    close.addEventListener("click", closeCard);
    close.focus({ preventScroll: true });
  }

  function closeCard() {
    if (cardBox.hidden) return;
    cardBox.hidden = true;
    if (selectedDot) selectedDot.focus({ preventScroll: true });
    tip.hidden = true;
  }

  document.addEventListener("keydown", function(e) { if (e.key === "Escape") closeCard(); });
  document.addEventListener("click", function(e) { if (!cardBox.contains(e.target)) closeCard(); });
  window.addEventListener("resize", function() {
    if ((root.clientWidth < 560) !== narrow) { closeCard(); draw(); }
  });

  draw();
}

document.addEventListener("DOMContentLoaded", function() { renderResearchTimeline("research-timeline"); });
