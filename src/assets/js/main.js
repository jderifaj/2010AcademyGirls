// Spam-safe emails: addresses ship reversed + base64 in data-email; build the mailto link here.
document.querySelectorAll("a[data-email]").forEach((a) => {
    const email = atob(a.dataset.email).split("").reverse().join("");
    a.href = "mailto:" + email;
    a.textContent = email;
});

document.addEventListener("DOMContentLoaded", () => {
    // Page parts and screen checks.
    const nav = document.querySelector("nav");
    const navContainer = document.querySelector(".nav-container");
    const menuToggle = document.getElementById("playerMenuToggle");
    const links = document.querySelectorAll(".jump-link");
    const curtain = document.getElementById("topCurtain");
    const backToTop = document.getElementById("backToTop");
    const mobileQuery = window.matchMedia("(max-width: 1279px)");
    const hoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const canHover = () => !mobileQuery.matches && hoverQuery.matches;
    const isMenuMode = () => menuToggle && getComputedStyle(menuToggle).display !== "none";

    // Header height as --nav-h: the phone Player Menu sticks right under the header (see styles.css).
    if (nav) {
        const setNavH = () => document.documentElement.style.setProperty("--nav-h", nav.offsetHeight + "px");
        setNavH();
        if ("ResizeObserver" in window) new ResizeObserver(setNavH).observe(nav);
    }

    // Intro: draw red box around Find Player, then flash jersey numbers (desktop only).
    let introDone = false;
    const intro = gsap.timeline({ defaults: { ease: "sine.inOut" }, onComplete: () => (introDone = true) });
    // The outline is drawn to the Find Player box's size (redrawn on resize), with a gap in the top line for the label.
    const outline = document.getElementById("outline");
    const outlineSvg = document.getElementById("drawing-path");
    const findLabel = document.querySelector(".find-player-text");
    const drawOutline = () => {
        const box = outlineSvg?.parentElement;
        if (!box || mobileQuery.matches) return false;
        const w = box.clientWidth, h = box.clientHeight, cx = w / 2;
        const gap = (findLabel?.offsetWidth || 120) / 2;
        outlineSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
        outline.setAttribute("d", `M${cx + gap},1 H${w - 1} V${h - 1} H1 V1 H${cx - gap}`);
        return true;
    };
    if (outline && drawOutline()) {
        const length = outline.getTotalLength();
        gsap.set(outline, { strokeDasharray: length, strokeDashoffset: length });
        intro.to(outline, { strokeDashoffset: 0, duration: 2.5, ease: "power2.inOut", onComplete: () => gsap.set(outline, { clearProps: "strokeDasharray,strokeDashoffset" }) });
    }
    // Redraw whenever the box itself changes size (window resize, menu/desktop switch, roster changes).
    if (outline && "ResizeObserver" in window) new ResizeObserver(() => drawOutline()).observe(outlineSvg.parentElement);
    if (!mobileQuery.matches) {
        intro.to(links, { backgroundColor: "var(--courage-red)", scale: 1.1, duration: 0.2, stagger: { each: 0.06, from: "end" } }, "-=1.0");
        intro.to(links, { backgroundColor: "var(--courage-navy)", scale: 1, duration: 0.6, stagger: 0.04 });
    }

    // Curtain: drop navy curtain, jump page behind it, lift curtain. No motion wanted = plain jump.
    let curtainBusy = false;
    function coverJump(scroll) {
        if (reduceMotion.matches) return scroll("instant");
        if (!curtain) return scroll("smooth");
        if (curtainBusy) return;
        curtainBusy = true;
        const inner = curtain.querySelector(".curtain-inner");
        gsap.timeline({ onComplete: () => { gsap.set(curtain, { autoAlpha: 0 }); curtainBusy = false; } })
            .set(curtain, { autoAlpha: 1, yPercent: -100 })
            .set(inner, { autoAlpha: 0, y: 24 })
            .to(curtain, { yPercent: 0, duration: 0.6, ease: "power3.inOut" })
            .to(inner, { autoAlpha: 1, y: 0, duration: 0.35, ease: "power2.out" }, "-=0.15")
            .add(() => scroll("instant"))
            .to(curtain, { yPercent: -100, duration: 0.7, ease: "power3.inOut" }, "+=0.7");
    }

    // Phone menu: open/close.
    function setMenuOpen(open) {
        if (!navContainer || !menuToggle) return;
        navContainer.classList.toggle("menu-open", open);
        menuToggle.setAttribute("aria-expanded", String(open));
    }
    menuToggle?.addEventListener("click", () => setMenuOpen(!navContainer.classList.contains("menu-open")));

    // Floating name: player name pops up over hovered jersey number.
    const clearFloatingNames = () => document.querySelectorAll(".floating-name").forEach((n) => n.remove());
    function showFloatingName(link) {
        const name = link.dataset.name;
        if (!name) return;
        clearFloatingNames();
        const rect = link.getBoundingClientRect();
        const top = rect.top + window.scrollY;
        const floater = Object.assign(document.createElement("div"), { className: "floating-name", innerText: name });
        document.body.appendChild(floater);
        gsap.set(floater, { left: rect.left + rect.width / 2, top, xPercent: -50, opacity: 0, scale: 0.5 });
        gsap.timeline({ onComplete: () => floater.remove() })
            .to(floater, { top: top - 48, opacity: 1, scale: 1.08, duration: 1.0, ease: "power1.out" })
            .to(floater, { x: 9, duration: 0.16, ease: "sine.inOut", repeat: 1, yoyo: true }, "-=0.68")
            .to(floater, { opacity: 0, top: top - 62, duration: 0.38, delay: 0.1, ease: "power1.in" });
    }

    // Screen size change: wipe leftover intro/hover styles from jersey numbers.
    function resetLinkStyles() {
        gsap.set(links, { clearProps: "backgroundColor,scale,transform" });
        if (mobileQuery.matches) clearFloatingNames();
    }
    resetLinkStyles();
    mobileQuery.addEventListener("change", resetLinkStyles);
    hoverQuery.addEventListener("change", resetLinkStyles);

    // Jersey numbers: hover = grow + show name; click = close menu, curtain jump to player.
    links.forEach((link) => {
        link.addEventListener("mouseenter", () => {
            if (!canHover() || !introDone) return;
            gsap.to(link, { scale: 1.07, duration: 0.18, ease: "power2.out", overwrite: true });
            showFloatingName(link);
        });
        link.addEventListener("mouseleave", () => {
            if (!canHover()) return;
            gsap.to(link, { scale: 1, duration: 0.2, ease: "power2.out", overwrite: true });
        });
        link.addEventListener("click", (e) => {
            e.preventDefault();
            const target = document.querySelector(link.getAttribute("href"));
            if (!target) return;
            // Phone: land just under the sticky header and Player Menu bar. Desktop: CSS scroll-margin handles it.
            const menuMode = isMenuMode();
            setMenuOpen(false);
            coverJump((behavior) => {
                if (!menuMode) return target.scrollIntoView({ behavior, block: "start" });
                const top = target.getBoundingClientRect().top + window.scrollY - (nav?.offsetHeight || 0) - (menuToggle?.offsetHeight || 0) - 8;
                window.scrollTo({ top: Math.max(top, 0), behavior });
            });
        });
    });

    // Back to Top: show after 500px scrolled; click = curtain jump to top.
    if (backToTop) {
        let shown = false;
        const update = () => {
            const show = window.scrollY > 500;
            if (show !== shown) gsap.to(backToTop, { autoAlpha: (shown = show) ? 1 : 0, duration: 0.3 });
        };
        window.addEventListener("scroll", update, { passive: true });
        update();
        backToTop.addEventListener("click", () => coverJump((behavior) => window.scrollTo({ top: 0, behavior })));
    }

    // Events carousel: drop events that have ended, then show one every 5s, a category at a time.
    // When the next event is in a new category, the title rolls over like a flip clock.
    // Pauses while hovered or focused; dots (current category only) jump to an event.
    document.querySelectorAll(".event-carousel").forEach((carousel) => {
        const pad = (n) => String(n).padStart(2, "0");
        const now = new Date();
        const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        const allDots = [...carousel.querySelectorAll(".event-dot")];
        [...carousel.querySelectorAll(".event-slide")].forEach((slide, i) => {
            if (slide.dataset.end < today) {
                slide.remove();
                allDots[i]?.remove();
            }
        });
        const slides = [...carousel.querySelectorAll(".event-slide")];
        const dots = [...carousel.querySelectorAll(".event-dot")];
        if (!slides.length) return carousel.remove();
        const title = carousel.querySelector(".event-title");
        const titleOf = (i) => slides[i].dataset.title;
        const inCategory = (i, c) => titleOf(i) === titleOf(c);

        // Date line under the name types itself in each time its slide shows.
        let typing;
        const typeIn = (el) => {
            clearInterval(typing);
            if (!el) return;
            const text = el.dataset.text;
            if (reduceMotion.matches) return (el.textContent = text);
            let i = 0;
            el.textContent = "";
            el.classList.add("is-typing");
            typing = setInterval(() => {
                el.textContent = text.slice(0, ++i);
                if (i >= text.length) {
                    clearInterval(typing);
                    setTimeout(() => el.classList.remove("is-typing"), 600);
                }
            }, 35);
        };

        // Title roll: old title tips back out of view, new one rolls up into place, as one block.
        const rollTitle = (text) => {
            if (title.textContent === text) return;
            gsap.killTweensOf(title);
            if (reduceMotion.matches) return (title.textContent = text);
            gsap.timeline()
                .to(title, { rotateX: 90, opacity: 0, duration: 0.22, ease: "power2.in" })
                .add(() => (title.textContent = text))
                .fromTo(title, { rotateX: -90, opacity: 0 }, { rotateX: 0, opacity: 1, duration: 0.5, ease: "back.out(2.2)" });
        };

        let current = 0;
        const show = (n) => {
            current = (n + slides.length) % slides.length;
            carousel.querySelectorAll(".event-when.is-typing").forEach((el) => el.classList.remove("is-typing"));
            rollTitle(titleOf(current));
            typeIn(slides[current].querySelector(".event-when"));
            const catSize = slides.filter((_, i) => inCategory(i, current)).length;
            let pos = 0;
            slides.forEach((s, i) => {
                s.hidden = i !== current;
                if (inCategory(i, current)) s.setAttribute("aria-label", `${++pos} of ${catSize}`);
            });
            dots.forEach((d, i) => {
                d.hidden = catSize < 2 || !inCategory(i, current);
                i === current ? d.setAttribute("aria-current", "true") : d.removeAttribute("aria-current");
            });
        };
        title.textContent = titleOf(0);
        show(0);
        dots.forEach((dot, i) => dot.addEventListener("click", () => show(i)));

        if (slides.length < 2) return;
        let paused = false;
        ["mouseenter", "focusin"].forEach((e) => carousel.addEventListener(e, () => (paused = true)));
        ["mouseleave", "focusout"].forEach((e) => carousel.addEventListener(e, () => (paused = false)));
        setInterval(() => {
            if (!paused && !document.hidden) show(current + 1);
        }, 5000);
    });
});
