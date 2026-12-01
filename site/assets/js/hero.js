/* hero.js — home page intro built with an anime.js timeline:
   wires draw themselves → components pop in → switch closes → current flows → lamp lights. */
(function () {
  "use strict";
  var svg = document.getElementById("hero-svg");
  if (!svg) return;
  var A = window.anime;
  var reduced = window.EE && window.EE.reduced();
  var loop = svg.querySelector("#h-loop");
  var lever = svg.querySelector("#h-lever");
  var glow = svg.querySelector("#h-glow");
  var dotsG = svg.querySelector("#h-dots");
  var reading = svg.querySelector("#h-reading");
  var NS = "http://www.w3.org/2000/svg";

  function finalState() {
    svg.classList.add("is-on");
    lever.style.transform = "rotate(0deg)";
    glow.style.opacity = "0.9";
    reading.textContent = "I = 0.5 A";
  }

  function makeDots(animate) {
    var len = loop.getTotalLength(), n = 26;
    for (var k = 0; k < n; k++) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("r", "3.6"); c.setAttribute("class", "dot");
      dotsG.appendChild(c);
      if (animate && A) {
        var mp = A.svg.createMotionPath(loop, (k + 0.001) / n);
        A.animate(c, { translateX: mp.translateX, translateY: mp.translateY, duration: 9000, ease: "linear", loop: true, opacity: { from: 0, to: 1, duration: 400 } });
      } else {
        var p = loop.getPointAtLength(len * (k + 0.5) / n);
        c.setAttribute("cx", p.x); c.setAttribute("cy", p.y);
      }
    }
  }

  if (reduced || !A) { finalState(); makeDots(false); return; }

  var drawable = A.svg.createDrawable(loop);
  var comps = svg.querySelectorAll(".h-comp");
  A.utils.set(comps, { opacity: 0, scale: 0.6 });
  A.utils.set(glow, { opacity: 0 });

  var tl = A.createTimeline({ defaults: { ease: "outQuad" }, delay: 250 });
  tl.add(drawable, { draw: ["0 0", "0 1"], duration: 1500, ease: "inOutQuad" })
    .add(comps, { opacity: [0, 1], scale: [0.6, 1], duration: 480, delay: A.stagger(110), ease: "outBack" }, "-=700")
    .add(lever, { rotate: [-30, 0], duration: 380, ease: "outBack" }, "+=150")
    .call(function () { svg.classList.add("is-on"); makeDots(true); })
    .add(glow, { opacity: [0, 0.95], duration: 700, ease: "outExpo" }, "+=150")
    .call(function () {
      var obj = { v: 0 };
      A.animate(obj, { v: 0.5, duration: 900, ease: "outExpo", onUpdate: function () { reading.textContent = "I = " + obj.v.toFixed(2) + " A"; } });
    });
})();
