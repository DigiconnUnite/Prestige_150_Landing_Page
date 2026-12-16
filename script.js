const $ = (s) => document.querySelector(s),
    hd = $("#hd"),
    nv = $("#nv"),
    bg = $("#bg");

const links = [...nv.querySelectorAll("a")],
    secs = links.map((a) => $(a.getAttribute("href")));

const setOn = (i) =>
    links.forEach((a, k) => {
        a.classList.toggle("on", k === i);
        k === i ?
            a.setAttribute("aria-current", "page") :
            a.removeAttribute("aria-current");
    });

const spy = () => {
    hd.classList.toggle("sc", scrollY > 60);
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

bg.onclick = () => {
    const o = nv.classList.toggle("open");
    bg.setAttribute("aria-expanded", o);
    bg.textContent = o ? "✕" : "☰";
};

links.forEach((a, i) => {
    a.onclick = () => {
        nv.classList.remove("open");
        bg.setAttribute("aria-expanded", "false");
        bg.textContent = "☰";
        setOn(i);
    };
});

const io = new IntersectionObserver(
    (entries) =>
    entries.forEach((x) => {
        if (x.isIntersecting) {
            x.target.classList.add("in");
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

document.querySelectorAll(".rv").forEach((e) => io.observe(e));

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
        const consentField = f.elements.namedItem("c");
        const consent = Boolean(consentField && consentField.checked);
        const valid =
            name.length > 0 &&
            /^[0-9+\s().-]{8,20}$/.test(phone) &&
            phoneDigits.length >= 8 &&
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
            interest.length > 0 &&
            consent;

        const showStatus = (message, state) => {
            if (!status) return;
            status.textContent = message;
            status.classList.toggle("ok", state === "ok");
            status.classList.toggle("err", state === "err");
        };

        if (!valid) {
            showStatus(
                "Please enter your name, a valid mobile number and email, select your interest, and tick the authorization box.",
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
                    countryCode: fieldValue("cc") || "+91",
                    phone,
                    email,
                    interest,
                    message: fieldValue("m"),
                    consent,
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
const gts = () => [...document.querySelectorAll(".gt:not([hidden])")];
document.querySelectorAll(".flt [data-f]").forEach((b) => {
    b.onclick = () => {
        document
            .querySelectorAll(".flt [data-f]")
            .forEach((x) => x.classList.toggle("on", x === b));
        document.querySelectorAll(".gt").forEach((t) => {
            t.hidden = !(b.dataset.f === "all" || t.dataset.g === b.dataset.f);
        });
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
    ovBars.forEach((b, k) => b.classList.toggle("on", k === ovIdx));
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
    `<span class="lb">${l}</span><h3 id="mt">${t}</h3>${s ? `<p class="sub">${s}</p>` : ""}`;

const inferInterest = (text) => {
    const s = String(text || "").toLowerCase();
    if (s.includes("2 bhk")) return "2 BHK";
    if (s.includes("3 bhk")) return "3 BHK";
    if (s.includes("4 bhk")) return "4 BHK";
    if (s.includes("site visit")) return "Site Visit";
    return "";
};

const createHeroFormHTML = (btn, cfg, source = "popup", interest = "") => {
    const heroForm = document.getElementById("enquire");
    if (heroForm) {
        const clone = heroForm.cloneNode(true);
        clone.removeAttribute("id");
        clone.className = "enquiry-form pop-form";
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
        if (btnSpan && btn) btnSpan.textContent = btn;

        const status = clone.querySelector(".form-status");
        if (status) {
            status.textContent = "";
            status.classList.remove("ok", "err");
        }
        return clone.outerHTML;
    }

    return `<form class="enquiry-form pop-form" data-form-source="${E(source)}" novalidate><input type="hidden" name="cfg" value="${E(cfg)}"><input class="form-honeypot" name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="form-row form-row--identity"><input class="form-field" name="n" placeholder="Full Name" aria-label="Full Name" autocomplete="name"><div class="phone-field-group"><select class="form-field country-code-select" name="cc" aria-label="Country Code"><option value="+91">+91 IN</option><option value="+1">+1 US</option><option value="+44">+44 UK</option><option value="+971">+971 UAE</option><option value="+65">+65 SG</option><option value="+61">+61 AU</option><option value="+966">+966 SA</option></select><input class="form-field" name="p" type="tel" inputmode="tel" placeholder="Mobile Number" aria-label="Mobile Number" autocomplete="tel"></div></div>
    <div class="form-row"><select class="form-field" name="i" aria-label="Interested In"><option value="">Interested In</option><option>2 BHK</option><option>3 BHK</option><option>4 BHK</option><option>Site Visit</option></select><input class="form-field" name="e" type="email" placeholder="Email Address" aria-label="Email Address" autocomplete="email"></div>
    <textarea class="form-field" name="m" placeholder="Message (Optional)" aria-label="Message"></textarea>
    <label class="contact-consent"><input type="checkbox" name="c"><span>I authorize project representatives to contact me via Call, SMS, Email or WhatsApp, even if my number is on DNC/NDNC. I have read the <a href="#" data-pop="privacy" data-w="wide">Privacy Policy</a> &amp; <a href="#" data-pop="disclaimer" data-w="wide">Disclaimer</a>.</span></label>
    <button class="btn l" type="submit"><span>${E(btn)}</span><span class="ar">→</span></button><div class="form-status" role="status" aria-live="polite"></div></form>`;
};

const showLb = (i) => {
    const g = gts();
    gi = (i + g.length) % g.length;
    const t = g[gi].dataset;
    mc.innerHTML = `<figure class="lbx"><img src="${E(t.src)}" alt="${E(t.alt)}" referrerpolicy="no-referrer"><figcaption class="lb-foot"><div><small>${E(t.n)} · ${E(t.cat)}</small><b id="mt">${E(t.t)}</b></div><div class="lnv"><button type="button" data-nav="-1" aria-label="Previous view">←</button><span>${gi + 1} / ${g.length}</span><button type="button" data-nav="1" aria-label="Next view">→</button></div></figcaption></figure>`;
};

const NOTE =
    "*Overall project starting price is ₹2.37 Cr* and overall starting area is 1370 Sq. Ft. Indicative area ranges and configuration-wise pricing are available on request and subject to official confirmation.";

function openPop(t) {
    const k = t.dataset.pop,
        d = t.dataset;
    let html = "",
        cls = "mdl-p";

    if (k === "lb") {
        cls = "mdl-p lbp";
        gi = gts().indexOf(t);
    } else if (k === "enq") {
        cls = "mdl-p bleed";
        html = `<div class="pop-split">
      <div class="pop-side">
        <div>
          <span class="lb">Prestige · Sector 150</span>
          <h4>Luxury 2, 3 &amp; 4 BHK Residences</h4>
          <p class="side-sub">Noida's premier green &amp; expressway corridor.</p>
        </div>
        <div class="pop-specs">
          <div><span>Starting Price</span><b>₹2.37 Cr*</b></div>
          <div><span>Starting Area</span><b>1,370 Sq. Ft.</b></div>
          <div><span>Development</span><b>15 Acres · 10 Towers</b></div>
        </div>
        <p class="pop-side-foot">Direct priority updates on pricing, floor plans &amp; site visits.</p>
      </div>
      <div class="pop-main">
        ${head(E(d.l || "Pre-Launch Priority Access"), E(d.t || "Enquire Now"), E(d.s || "Share your details and our team will get back to you shortly."))}
        ${createHeroFormHTML(d.b || "Submit Enquiry", d.t || "Enquire Now", d.source || "popup", d.interest || "")}
      </div>
    </div>`;
    } else if (k === "cfg") {
        cls = "mdl-p wide bleed";
        html = `<div class="pop-split eq">
      <div class="pop-brief">
        <div>
          <div class="mim" style="background-image:${E(d.img)}"></div>
          <div style="margin-top:14px">${head(E(d.c), E(d.title), E(d.desc))}</div>
        </div>
        <div class="kv"><div><small>Indicative Area</small><b>${E(d.area)}</b></div><div><small>Price (Onwards)</small><b>${E(d.price)}</b></div></div>
        <p class="nt">${E(NOTE)}</p>
      </div>
      <div class="pop-main white">
        <span class="lb">Official Cost Sheet</span>
        <h3 class="pop-head-pad">Request Price Details</h3>
        <p class="sub">Selected configuration: <b>${E(d.title)}</b></p>
        ${createHeroFormHTML("Get Price Details", d.title, "popup")}
      </div>
    </div>`;
    } else if (k === "plan") {
        cls = "mdl-p wide bleed";
        const it = (d.items || "").split(";").map((s) => s.split("|")),
            m = d.pv === "master";
        html = `<div class="pop-split eq">
      <div class="pop-brief">
        <div>
          <div class="pv${m ? " master" : ""}"><span>${m ? "Master Plan" : "Floor Plan"} Available on Request</span></div>
          <div style="margin-top:14px">${head("Architectural Preview", E(d.title), E(d.desc))}</div>
        </div>
        <div class="spec-list">${it.map(([a, b]) => `<div><span>${E(a)}</span><b>${E(b)}</b></div>`).join("")}</div>
        <p class="nt">Illustrative schematic only (not to scale). Official verified plans &amp; dimension sheets are shared upon enquiry.</p>
      </div>
      <div class="pop-main white">
        <span class="lb">Verified Architectural PDF</span>
        <h3 class="pop-head-pad">${E(m ? "Request Master Plan" : "Request Floor Plan")}</h3>
        <p class="sub">Receive high-resolution ${E(d.title)} layout &amp; unit dimensions.</p>
        ${createHeroFormHTML(m ? "Request Official Master Plan" : "Request Official Floor Plan", d.title, "popup")}
      </div>
    </div>`;
    } else {
        const tp = document.getElementById("t-" + k);
        if (!tp) return;
        if (k === "enquiry-success") cls = "mdl-p pop-success-mdl";
        else if (k === "overview" || k === "developer") cls = "mdl-p wide bleed";
        else if (k === "amenities" || k === "privacy" || k === "disclaimer" || d.w === "wide")
            cls = "mdl-p wide";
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
        document.documentElement.classList.add("mo");
        mdl.hidden = false;
        requestAnimationFrame(() => mdl.classList.add("show"));
    }
    mp.focus();
}

function closePop() {
    if (mdl.hidden) return;
    mdl.classList.remove("show");
    setTimeout(() => {
        mdl.hidden = true;
        mc.innerHTML = "";
        document.documentElement.classList.remove("mo");
        if (lastFocus && lastFocus.focus) lastFocus.focus();
    }, 220);
}

/* ---------- mid-page scroll enquiry trigger (uses unified hero form) ---------- */
const MID_POP_STORAGE_KEY = "prestige_mid_scroll_pop";
let midPopShown = false;
try {
    midPopShown = sessionStorage.getItem(MID_POP_STORAGE_KEY) === "1";
} catch (_) {
    midPopShown = false;
}

const markMidPopShown = () => {
    midPopShown = true;
    try {
        sessionStorage.setItem(MID_POP_STORAGE_KEY, "1");
    } catch (_) {
        /* ignore storage restrictions */
    }
};

const checkMidPageEnquiryPopup = () => {
    if (midPopShown || userEngagedForm || !mdl.hidden) return;
    const maxScroll = document.documentElement.scrollHeight - innerHeight;
    if (maxScroll <= 400) return;
    if (scrollY >= maxScroll * 0.46) {
        markMidPopShown();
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

addEventListener("scroll", checkMidPageEnquiryPopup, { passive: true });

document.addEventListener("click", (e) => {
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
        nv.classList.remove("open");
        bg.setAttribute("aria-expanded", "false");
        bg.textContent = "☰";
        openPop(t);
    }
});

mx.onclick = closePop;
mdl.addEventListener("click", (e) => {
    if (e.target === mdl) closePop();
});

addEventListener("keydown", (e) => {
    if (mdl.hidden) return;
    if (e.key === "Escape") closePop();
    else if (
        mp.classList.contains("lbp") &&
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
