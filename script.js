const $ = (s) => document.querySelector(s),
    hd = $("#hd"),
    nv = $("#nv"),
    bg = $("#bg");

// Only track section links in the primary navigation. Utility links such as
// the mobile "Enquire Now" action point to elements inside a section and
// would otherwise keep overriding the active section while scrolling.
const links = [...nv.querySelectorAll("ul > li:not(.nav-mobile-actions) > a")].filter((a) => {
        const href = a.getAttribute("href") || "";
        return href.startsWith("#") && $(href);
    }),
    secs = links.map((a) => $(a.getAttribute("href")));

const setOn = (i) =>
    links.forEach((a, k) => {
        a.classList.toggle("is-active", k === i);
        k === i ?
            a.setAttribute("aria-current", "page") :
            a.removeAttribute("aria-current");
    });

const spy = () => {
    hd.classList.toggle("is-scrolled", scrollY > 60);
    let c = 0;
    secs.forEach((e, i) => {
        if (e && e.getBoundingClientRect().top <= innerHeight * 0.35) c = i;
    });
    if (innerHeight + scrollY >= document.body.scrollHeight - 4)
        c = secs.length - 1;
    setOn(c);
};

spy();
addEventListener("scroll", spy, { passive: true });
addEventListener("resize", spy);

const closeMobileMenu = () => {
    nv.classList.remove("is-open");
    hd.classList.remove("menu-open");
    document.documentElement.classList.remove("menu-open");
    bg.setAttribute("aria-expanded", "false");
    bg.setAttribute("aria-label", "Menu");
    bg.textContent = "☰";
};

bg.onclick = () => {
    const o = nv.classList.toggle("is-open");
    bg.setAttribute("aria-expanded", o);
    bg.setAttribute("aria-label", o ? "Close menu" : "Menu");
    bg.textContent = o ? "✕" : "☰";
    hd.classList.toggle("menu-open", o);
    document.documentElement.classList.toggle("menu-open", o);
};

links.forEach((a, i) => {
    a.onclick = () => {
        nv.classList.remove("is-open");
        hd.classList.remove("menu-open");
        document.documentElement.classList.remove("menu-open");
        bg.setAttribute("aria-expanded", "false");
        bg.setAttribute("aria-label", "Menu");
        bg.textContent = "☰";
        setOn(i);
    };
});

const io = new IntersectionObserver(
    (entries) =>
    entries.forEach((x) => {
        if (x.isIntersecting) {
            x.target.classList.add("is-visible");
            io.unobserve(x.target);
            x.target.querySelectorAll("[data-n]").forEach((c) => {
                const n = +c.dataset.n,
                    p = c.dataset.pre || "",
                    s = c.dataset.suf || "",
                    t = performance.now();
                (function f(now) {
                    const k = Math.min((now - t) / 1400, 1);
                    c.textContent = p + Math.round(n * (1 - Math.pow(1 - k, 3))) + s;
                    if (k < 1) requestAnimationFrame(f);
                })(t);
            });
        }
    }), { threshold: 0.12 },
);

document.querySelectorAll(".reveal-on-scroll").forEach((e) => io.observe(e));

/* ---------- unified forms (hero + contact + popups) ---------- */
let userEngagedForm = false;

const markFormEngaged = () => {
    userEngagedForm = true;
};

const bindForm = (f) => {
    f.addEventListener("focusin", markFormEngaged, { once: true });

    f.onsubmit = async(e) => {
        e.preventDefault();
        markFormEngaged();
        const status = f.querySelector(".form-status");
        const fieldValue = (name) => {
            const field = f.elements.namedItem(name);
            return field && "value" in field ? field.value.trim() : "";
        };
        const name = fieldValue("n");
        const phone = fieldValue("p");
        const phoneDigits = phone.replace(/\D/g, "");
        const email = fieldValue("e");
        const interest = fieldValue("i");
        const valid =
            name.length > 0 &&
            /^[0-9+\s().-]{8,20}$/.test(phone) &&
            phoneDigits.length >= 8 &&
            (!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) &&
            interest.length > 0;

        const showStatus = (message, state) => {
            if (!status) return;
            status.textContent = message;
            status.classList.toggle("status-success", state === "ok");
            status.classList.toggle("status-error", state === "err");
        };

        if (!valid) {
            showStatus(
                "Please enter your name, a valid mobile number and email, select your interest.",
                "err",
            );
            return;
        }

        const submitButton = f.querySelector('button[type="submit"]');
        if (submitButton) submitButton.disabled = true;
        showStatus("Sending your enquiry…", "");

        try {
            const response = await fetch("./submit-enquiry.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    phone,
                    email,
                    interest,
                    message: fieldValue("m"),
                    source: f.dataset.formSource || "popup",
                    configuration: fieldValue("cfg") || interest,
                    pageUrl: window.location.href,
                    website: fieldValue("website"),
                }),
            });
            const raw = await response.text();
            let result = {};
            try {
                result = raw ? JSON.parse(raw) : {};
            } catch (_) {
                result = {};
            }

            const submissionSaved = result.success === true || result.ok === true;
            if (!response.ok || !submissionSaved) {
                throw new Error(
                    result.message || result.error || "We couldn't send your enquiry. Please try again.",
                );
            }

            showStatus("Thank you! Your enquiry has been received.", "ok");
            f.reset();
            openPop({ dataset: { pop: "enquiry-success" } });
        } catch (error) {
            showStatus(
                error.message || "Could not send your enquiry. Please try again in a moment.",
                "err",
            );
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    };
};

document.querySelectorAll("form.enquiry-form").forEach(bindForm);

/* ---------- gallery filter ---------- */
const gts = () => [...document.querySelectorAll(".gallery-item:not([hidden])")];
document.querySelectorAll(".gallery-filters [data-f]").forEach((b) => {
    b.onclick = () => {
        document
            .querySelectorAll(".gallery-filters [data-f]")
            .forEach((x) => x.classList.toggle("is-active", x === b));
        document.querySelectorAll(".gallery-item").forEach((t) => {
            t.hidden = !(b.dataset.f === "all" || t.dataset.g === b.dataset.f);
        });
    };
});

/* ---------- nearby places category tabs ---------- */
const nbTabs = [...document.querySelectorAll(".nearby-tab")];
const nbPanels = [...document.querySelectorAll(".nearby-panel")];
nbTabs.forEach((tab) => {
    tab.onclick = () => {
        const key = tab.dataset.nb;
        nbTabs.forEach((button) => {
            const active = button === tab;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-selected", active ? "true" : "false");
        });
        nbPanels.forEach((panel) => {
            const match = panel.dataset.nbPanel === key;
            panel.classList.toggle("is-active", match);
            panel.hidden = !match;
        });
    };
});

/* ---------- FAQ accordion ---------- */
const faqItems = [...document.querySelectorAll(".faq-item")];
faqItems.forEach((item) => {
    const button = item.querySelector(".faq-question");
    const ans = item.querySelector(".faq-answer");
    if (!button || !ans) return;
    button.onclick = () => {
        const opening = !item.classList.contains("is-active");
        faqItems.forEach((other) => {
            if (other !== item) {
                other.classList.remove("is-active");
                const ob = other.querySelector(".faq-question");
                const oa = other.querySelector(".faq-answer");
                if (ob) ob.setAttribute("aria-expanded", "false");
                if (oa) oa.hidden = true;
            }
        });
        item.classList.toggle("is-active", opening);
        button.setAttribute("aria-expanded", opening ? "true" : "false");
        ans.hidden = !opening;
    };
});

/* ---------- overview showcase carousel ---------- */
const ovPh = $("#ov-ph"),
    ovNum = $("#ov-num"),
    ovBars = [...document.querySelectorAll("[data-ov-i]")],
    ovImgs = [
        "images/about-clubhouse.jpg",
        "images/hero.jpg",
        "images/courtyard.jpg",
        "images/evening-view.jpg",
    ];
let ovIdx = 0;
const setOv = (i) => {
    if (!ovPh) return;
    ovIdx = (i + ovImgs.length) % ovImgs.length;
    ovPh.style.setProperty("--ov-img", `url(${ovImgs[ovIdx]})`);
    if (ovNum) ovNum.innerHTML = `<b>0${ovIdx + 1}</b> / 0${ovImgs.length}`;
    ovBars.forEach((b, k) => b.classList.toggle("is-active", k === ovIdx));
};
document.querySelectorAll("[data-ov]").forEach((b) => {
    b.onclick = () => setOv(ovIdx + +b.dataset.ov);
});
ovBars.forEach((b) => {
    b.onclick = () => setOv(+b.dataset.ovI);
});

/* ---------- popup ---------- */
const mdl = $("#mdl"),
    mp = $("#mp"),
    mc = $("#mc"),
    mx = $("#mx");
let lastFocus = null,
    gi = 0;

const E = (s) =>
    String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/"/g, "&quot;");

const head = (l, t, s) =>
    `<span class="section-label">${l}</span><h3 id="mt">${t}</h3>${s ? `<p class="modal-subtitle">${s}</p>` : ""}`;

const inferInterest = (text) => {
    const s = String(text || "").toLowerCase();
    if (s.includes("2 bhk")) return "2 BHK";
    if (s.includes("3 bhk")) return "3 BHK";
    if (s.includes("4 bhk")) return "4 BHK";
    if (s.includes("site visit")) return "Site Visit";
    return "";
};

const createHeroFormHTML = (button, cfg, source = "popup", interest = "") => {
    const heroForm = document.getElementById("enquire");
    if (heroForm) {
        const clone = heroForm.cloneNode(true);
        clone.removeAttribute("id");
        clone.className = "enquiry-form modal-form";
        clone.dataset.formSource = source;
        clone.reset();

        const cfgField = clone.elements.namedItem("cfg");
        if (cfgField) cfgField.value = cfg || "";

        const interestField = clone.elements.namedItem("i");
        const matchedInterest = interest || inferInterest(cfg);
        if (interestField && matchedInterest) {
            interestField.value = matchedInterest;
        }

        const btnSpan = clone.querySelector('button[type="submit"] > span:first-child');
        if (btnSpan && button) btnSpan.textContent = button;

        const status = clone.querySelector(".form-status");
        if (status) {
            status.textContent = "";
            status.classList.remove("status-success", "status-error");
        }
        return clone.outerHTML;
    }

    return `<form class="enquiry-form modal-form" data-form-source="${E(source)}" novalidate><input type="hidden" name="cfg" value="${E(cfg)}"><input class="form-honeypot" name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="form-row form-row--identity"><input class="form-field" name="n" placeholder="Full Name" aria-label="Full Name" autocomplete="name"><input class="form-field" name="p" type="tel" inputmode="tel" placeholder="Mobile Number" aria-label="Mobile Number" autocomplete="tel"></div>
    <div class="form-row"><select class="form-field" name="i" aria-label="Interested In"><option value="">Interested In</option><option>2 BHK</option><option>3 BHK</option><option>4 BHK</option><option>Site Visit</option></select><input class="form-field" name="e" type="email" placeholder="Email Address" aria-label="Email Address" autocomplete="email"></div>
    <textarea class="form-field" name="m" placeholder="Message (Optional)" aria-label="Message"></textarea>
    <button class="button button--gold" type="submit"><span>${E(button)}</span><span class="arrow-icon">→</span></button><div class="form-status" role="status" aria-live="polite"></div></form>`;
};

const showLb = (i) => {
    const g = gts();
    gi = (i + g.length) % g.length;
    const t = g[gi].dataset;
    mc.innerHTML = `<figure class="lightbox-image"><div class="lightbox-stage"><img src="${E(t.src)}" alt="${E(t.alt)}" referrerpolicy="no-referrer"><span class="lightbox-badge">Artistic Image</span></div><figcaption class="lightbox-footer"><div><small>${E(t.n)} · ${E(t.cat)}</small><b id="mt">${E(t.t)}</b></div><div class="lightbox-navigation"><button type="button" data-nav="-1" aria-label="Previous view">←</button><span>${gi + 1} / ${g.length}</span><button type="button" data-nav="1" aria-label="Next view">→</button></div></figcaption></figure>`;
};

const NOTE =
    "*Tentative starting price is ₹2.5 Cr* onwards across apartment sizes of 1,250, 1,520, 2,000, 2,400 – 3,200 Sq. Ft. Allotment expected 10th Dec; indicative pricing and plans are subject to official confirmation.";

function openPop(t) {
    const k = t.dataset.pop,
        d = t.dataset;
    let html = "",
        cls = "modal-panel";

    if (k === "lb") {
        cls = "modal-panel modal-panel--lightbox";
        gi = gts().indexOf(t);
    } else if (k === "enq") {
        cls = "modal-panel modal-panel--flush modal-panel--enquiry";
        html = `<div class="modal-split-layout">
      <div class="modal-side">
        <div>
          <span class="section-label">Prestige · Sector 150</span>
          <h4>Luxury 2, 3 &amp; 4 BHK Residences</h4>
          <p class="modal-side-description">14.82 acres &middot; 12 towers of 25 floors along Noida's expressway corridor.</p>
        </div>
        <div class="modal-specifications">
          <div><span>Starting Price</span><b>₹2.5 Cr* Onwards</b></div>
          <div><span>Apartment Sizes</span><b>1,250 &ndash; 3,200 Sq. Ft.</b></div>
          <div><span>Development</span><b>14.82 Acres &middot; 12 Towers</b></div>
          <div><span>Expected Allotment</span><b>10th Dec</b></div>
        </div>
        <p class="modal-side-footer">Direct priority updates on pricing, floor plans &amp; launch allocation.</p>
      </div>
      <div class="modal-main">
        ${head(E(d.l || "Pre-Launch Priority Access"), E(d.t || "Enquire Now"), E(d.s || "Share your details and our team will get back to you shortly."))}
        ${createHeroFormHTML(d.b || "Submit Enquiry", d.t || "Enquire Now", d.source || "popup", d.interest || "")}
      </div>
    </div>`;
    } else if (k === "cfg") {
        cls = "modal-panel modal-panel--wide modal-panel--flush";
        html = `<div class="modal-split-layout feature-grid--equal">
      <div class="modal-brief">
        <div>
          <div class="modal-image" style="background-image:${E(d.img)}"></div>
          <div style="margin-top:14px">${head(E(d.c), E(d.title), E(d.desc))}</div>
        </div>
        <div class="key-value-grid"><div><small>Apartment Size</small><b>${E(d.area)}</b></div><div><small>Tentative Price</small><b>${E(d.price)}</b></div></div>
        <p class="content-note">${E(NOTE)}</p>
      </div>
      <div class="modal-main panel--light">
        <span class="section-label">Official Cost Sheet</span>
        <h3 class="modal-heading">Request Price Details</h3>
        <p class="modal-subtitle">Selected configuration: <b>${E(d.title)}</b></p>
        ${createHeroFormHTML("Get Price Details", d.title, "popup")}
      </div>
    </div>`;
    } else if (k === "plan") {
        cls = "modal-panel modal-panel--wide modal-panel--flush";
        const it = (d.items || "").split(";").map((s) => s.split("|")),
            m = d.pv === "master";
        html = `<div class="modal-split-layout feature-grid--equal">
      <div class="modal-brief">
        <div>
          <div class="plan-preview${m ? " master-plan" : ""}"><span>${m ? "Master Plan" : "Floor Plan"} Available on Request</span></div>
          <div style="margin-top:14px">${head("Architectural Preview", E(d.title), E(d.desc))}</div>
        </div>
        <div class="spec-list">${it.map(([a, b]) => `<div><span>${E(a)}</span><b>${E(b)}</b></div>`).join("")}</div>
        <p class="content-note">Illustrative schematic only (not to scale). Official verified plans &amp; dimension sheets are shared upon enquiry.</p>
      </div>
      <div class="modal-main panel--light">
        <span class="section-label">Verified Architectural PDF</span>
        <h3 class="modal-heading">${E(m ? "Request Master Plan" : "Request Floor Plan")}</h3>
        <p class="modal-subtitle">Receive high-resolution ${E(d.title)} layout &amp; unit dimensions.</p>
        ${createHeroFormHTML(m ? "Request Official Master Plan" : "Request Official Floor Plan", d.title, "popup")}
      </div>
    </div>`;
    } else {
        const tp = document.getElementById("t-" + k);
        if (!tp) return;
        if (k === "enquiry-success") cls = "modal-panel modal-panel--success";
        else if (k === "overview" || k === "developer") cls = "modal-panel modal-panel--wide modal-panel--flush";
        else if (k === "amenities" || k === "privacy" || k === "disclaimer" || d.w === "wide")
            cls = "modal-panel modal-panel--wide";
        html = tp.innerHTML;
    }

    mp.className = cls;
    if (k === "lb") showLb(gi);
    else mc.innerHTML = html;

    mc.querySelectorAll("form").forEach((formEl) => {
        const presetInterest = formEl.querySelector('select[name="i"]')?.getAttribute("value");
        if (presetInterest) formEl.elements.namedItem("i").value = presetInterest;
        const matched = inferInterest(formEl.elements.namedItem("cfg")?.value);
        if (matched && formEl.elements.namedItem("i") && !formEl.elements.namedItem("i").value) {
            formEl.elements.namedItem("i").value = matched;
        }
        bindForm(formEl);
    });
    mc.scrollTop = 0;

    if (mdl.hidden) {
        lastFocus = document.activeElement;
        const sbw = innerWidth - document.documentElement.clientWidth;
        document.documentElement.style.setProperty("--sbw", sbw + "px");
        document.documentElement.classList.add("modal-open");
        mdl.hidden = false;
        requestAnimationFrame(() => mdl.classList.add("is-open"));
    }
    mp.focus();
}

function closePop() {
    if (mdl.hidden) return;
    mdl.classList.remove("is-open");
    setTimeout(() => {
        mdl.hidden = true;
        mc.innerHTML = "";
        document.documentElement.classList.remove("modal-open");
        if (lastFocus && lastFocus.focus) lastFocus.focus();
    }, 220);
}

/* ---------- mid-page scroll enquiry trigger (uses unified hero form) ---------- */
let midPopShown = false;

const checkMidPageEnquiryPopup = () => {
    if (midPopShown || userEngagedForm || !mdl || !mdl.hidden) return;
    const doc = document.documentElement;
    const maxScroll = doc.scrollHeight - window.innerHeight;
    if (maxScroll <= 300) return;
    const currentScroll = window.scrollY || doc.scrollTop || document.body.scrollTop || 0;
    if (currentScroll >= maxScroll * 0.4) {
        midPopShown = true;
        openPop({
            dataset: {
                pop: "enq",
                l: "Pre-Launch Priority Access",
                t: "Request Project Details",
                s: "Receive official pricing, floor plan availability & launch updates.",
                b: "Submit Enquiry",
                source: "scroll-popup",
            },
        });
    }
};

window.addEventListener("scroll", checkMidPageEnquiryPopup, { passive: true });

document.addEventListener("click", (e) => {
    if (
        hd.classList.contains("menu-open") &&
        !e.target.closest("#nv, #bg")
    ) {
        closeMobileMenu();
    }
    if (e.target.closest("[data-close-pop]")) {
        e.preventDefault();
        closePop();
        return;
    }
    const nav = e.target.closest("[data-nav]");
    if (nav) {
        showLb(gi + +nav.dataset.nav);
        return;
    }
    const t = e.target.closest("[data-pop]");
    if (t) {
        e.preventDefault();
        if (hd.classList.contains("menu-open")) closeMobileMenu();
        openPop(t);
    }
});

mx.onclick = closePop;
mdl.addEventListener("click", (e) => {
    if (e.target === mdl) closePop();
});

addEventListener("keydown", (e) => {
    if (e.key === "Escape" && hd.classList.contains("menu-open")) {
        e.preventDefault();
        closeMobileMenu();
        return;
    }
    if (mdl.hidden) return;
    if (e.key === "Escape") closePop();
    else if (
        mp.classList.contains("modal-panel--lightbox") &&
        (e.key === "ArrowLeft" || e.key === "ArrowRight")
    )
        showLb(gi + (e.key === "ArrowRight" ? 1 : -1));
    else if (e.key === "Tab") {
        const f = [
            ...mp.querySelectorAll(
                'a[href],button:not([disabled]),input,select,textarea',
            ),
        ].filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        const a = f[0],
            z = f[f.length - 1];
        if (
            e.shiftKey &&
            (document.activeElement === a || document.activeElement === mp)
        ) {
            e.preventDefault();
            z.focus();
        } else if (!e.shiftKey && document.activeElement === z) {
            e.preventDefault();
            a.focus();
        }
    }
});

/* ---------- floating bottom-right quick action button (Call & WhatsApp) ---------- */
(() => {
    const qa = $("#qa");
    const qaToggle = $("#qa-toggle");
    const qaMenu = $("#qa-menu");
    if (!qa || !qaToggle || !qaMenu) return;

    const setQaOpen = (open) => {
        qa.classList.toggle("is-open", open);
        qaToggle.setAttribute("aria-expanded", String(open));
        qaToggle.setAttribute(
            "aria-label",
            open ? "Close quick contact options" : "Open quick contact options",
        );
        qaMenu.setAttribute("aria-hidden", String(!open));
    };

    qaToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        setQaOpen(!qa.classList.contains("is-open"));
    });

    qaMenu.addEventListener("click", (e) => {
        if (e.target.closest(".quick-action-item")) {
            setQaOpen(false);
        }
    });

    document.addEventListener("click", (e) => {
        if (!qa.classList.contains("is-open")) return;
        if (!e.target.closest("#qa")) {
            setQaOpen(false);
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && qa.classList.contains("is-open")) {
            setQaOpen(false);
            qaToggle.focus();
        }
    });
})();