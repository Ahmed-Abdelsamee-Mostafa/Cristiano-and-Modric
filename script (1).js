document.addEventListener("DOMContentLoaded", () => {

    // =============================
    // SAFE STORAGE (works even if localStorage is blocked)
    // =============================
    const storage = {
        get(key) {
            try { return localStorage.getItem(key); } catch (e) { return null; }
        },
        set(key, value) {
            try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
        }
    };

    // =============================
    // FLAGS
    // =============================
    function flagTag(code, alt) {
        return `<img src="https://flagcdn.com/w40/${code}.png" alt="${alt}" class="flag">`;
    }

    // =============================
    // MATCH TIME
    // =============================
    const targetDate = new Date("2026-07-03T02:00:00+03:00").getTime();

    const days = document.getElementById("days");
    const hours = document.getElementById("hours");
    const minutes = document.getElementById("minutes");
    const seconds = document.getElementById("seconds");
    const message = document.getElementById("message");

    // =============================
    // CLOCK
    // =============================
    const clock = document.getElementById("clock");

    function updateClock() {
        const now = new Date();
        clock.innerHTML = "🕒 " + now.toLocaleTimeString("ar-EG");
    }

    setInterval(updateClock, 1000);
    updateClock();

    // =============================
    // COUNTDOWN
    // =============================
    let counter;
    let matchStarted = false;

    function countdown() {

        const now = new Date().getTime();
        const diff = targetDate - now;

        if (diff <= 0) {

            clearInterval(counter);

            const countdownBox = document.querySelector(".countdown");
            if (countdownBox) countdownBox.style.display = "none";

            message.innerHTML = "🎉 بدأت المباراة!";

            if (!matchStarted) {
                matchStarted = true;
                startConfetti();
                playCrowd();
                startLiveMatch();
            }

            return;
        }

        days.innerHTML = Math.floor(diff / (1000 * 60 * 60 * 24));
        hours.innerHTML = String(Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))).padStart(2, "0");
        minutes.innerHTML = String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, "0");
        seconds.innerHTML = String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, "0");
    }

    counter = setInterval(countdown, 1000);
    countdown();

    // =============================
    // SOUND (autoplay-safe)
    // =============================
    const crowdSound = document.getElementById("crowdSound");
    const goalSound = document.getElementById("goalSound");
    const missSound = document.getElementById("missSound");

    function playCrowd() {
        crowdSound?.play().catch(() => { /* autoplay blocked until user interacts */ });
    }

    function playGoalSound() {
        goalSound?.play().catch(() => {});
    }

    function playMissSound() {
        missSound?.play().catch(() => {});
    }

    // =============================
    // DARK MODE
    // =============================
    const darkToggle = document.getElementById("darkToggle");

    function applyDarkLabel() {
        darkToggle.innerHTML = document.body.classList.contains("dark")
            ? "☀️ Light Mode"
            : "🌙 Dark Mode";
    }

    darkToggle.addEventListener("click", () => {
        document.body.classList.toggle("dark");
        storage.set("dark", document.body.classList.contains("dark"));
        applyDarkLabel();
    });

    if (storage.get("dark") === "true") {
        document.body.classList.add("dark");
    }

    applyDarkLabel();

    // =============================
    // TEAM SELECT
    // =============================
    const support = document.getElementById("support");
    const result = document.getElementById("result");
    const progress = document.getElementById("progressFill");
    const percent = document.getElementById("percent");
    const prediction = document.getElementById("prediction");
    const ronaldoImg = document.querySelector(".ronaldo");
    const modricImg = document.querySelector(".modric");
    const bothImage = document.getElementById("bothImage");

    const predictions = {
        ronaldo: "🔮 توقعنا: البرتغال هتاخد المباراة 2-1",
        modric: "🔮 توقعنا: كرواتيا هتفاجئ الجميع 1-0",
        both: "🔮 توقعنا: مباراة متعادلة ومثيرة 1-1"
    };

    if (storage.get("team")) {
        support.value = storage.get("team");
        updateChoice();
    }

    support.addEventListener("change", () => {
        storage.set("team", support.value);
        updateChoice();
    });

    function updateChoice() {

        if (support.value === "ronaldo") {
            result.innerHTML = `احااا يا شافعي هتشجع كريستيانو و هتسيب مودريتش يخسر`;
            progress.style.width = "100%";
            percent.innerHTML = `100% ${flagTag('pt', 'Portugal')} Portugal`;
        }

        else if (support.value === "modric") {
            result.innerHTML = `احااا يا شافعي هتشجع مودريتش و هتسيب كريستيانو يخسر`;
            progress.style.width = "100%";
            percent.innerHTML = `100% ${flagTag('hr', 'Croatia')} Croatia`;
        }

        else if (support.value === "both") {
            result.innerHTML = "ايوا كده يا شافعي شجع كريس و لوكا GOATS❤️ ";
            progress.style.width = "50%";
            percent.innerHTML = "50/50";
        }

        else {
            result.innerHTML = "";
            progress.style.width = "0%";
            percent.innerHTML = "";
        }

        prediction.innerHTML = predictions[support.value] || "";

        if (support.value === "both") {
            ronaldoImg.style.display = "none";
            modricImg.style.display = "none";
            bothImage.classList.add("show");
        } else {
            ronaldoImg.style.display = "";
            modricImg.style.display = "";
            bothImage.classList.remove("show");
        }
    }

    // =============================
    // LIVE MATCH (real API + simulated fallback)
    // =============================
    const scoreBoard = document.getElementById("scoreboard");
    const shotsP = document.getElementById("shotsP");
    const shotsC = document.getElementById("shotsC");
    const commentator = document.getElementById("commentator");

    let scoreIntervalId = null;
    let commentIntervalId = null;
    let apiIntervalId = null;
    let shots = { p: 0, c: 0 };
    let lastScore = { p: 0, c: 0 };
    let usingRealApi = false;

    const comments = [
        "🔥 هجمة خطيرة!",
        "⚽ تسديدة قوية!",
        "🧤 تصدّي رائع!",
        "⚡ المباراة مشتعلة!",
        "🎯 فرصة ضائعة!"
    ];

    function renderScoreboard(p, c) {
        scoreBoard.innerHTML = `${flagTag('pt', 'البرتغال')} ${p} - ${c} ${flagTag('hr', 'كرواتيا')}`;
    }

    function getCurrentScore() {
        const digits = scoreBoard.textContent.match(/\d+/g) || ["0", "0"];
        return { p: parseInt(digits[0], 10), c: parseInt(digits[1], 10) };
    }

    // ---------------------------------------------------------------
    // خيار الـ API الحقيقي: بيستخدم TheSportsDB (خدمة نتائج مباريات
    // مجانية) للبحث عن نتيجة مباراة البرتغال × كرواتيا (دور الـ 32،
    // كأس العالم 2026) لحظيًا لما تتسجل عندهم.
    //
    // ملحوظتين مهمتين:
    // 1) بعض نقاط الوصول عند TheSportsDB مفعّلش عليها CORS، يعني
    //    المتصفح ممكن يمنع الطلب من جانب العميل. لو حصل كده، الكود
    //    هيمسك الخطأ ويرجع تلقائيًا لوضع المحاكاة من غير ما يبوّظ الموقع.
    // 2) المفتاح المجاني "123" محدود الاستخدام (بحث واحد بس). لو
    //    عايز موثوقية أعلى وقت المباراة الفعلية، الأفضل تعمل حساب
    //    Premium عندهم أو تستخدم API تاني زي api-football.com
    //    وتحط الـ endpoint بتاعه هنا بدل التجريبي.
    // ---------------------------------------------------------------
    const API_CONFIG = {
        enabled: true,
        eventQuery: "Portugal_vs_Croatia",
        eventDate: "2026-07-02", // تاريخ المباراة بتوقيت تورونتو (كيك أوف الخميس مساءً)
        endpoint: (query, date) =>
            `https://www.thesportsdb.com/api/v1/json/123/searchevents.php?e=${query}&d=${date}`,
        pollIntervalMs: 20000
    };

    async function fetchRealScore() {

        if (!API_CONFIG.enabled) return null;

        try {
            const res = await fetch(API_CONFIG.endpoint(API_CONFIG.eventQuery, API_CONFIG.eventDate));
            if (!res.ok) return null;

            const data = await res.json();
            const event = data?.event?.[0];

            if (!event || event.intHomeScore === null || event.intAwayScore === null) {
                return null; // المباراة لسه مالهاش نتيجة مسجّلة، أو مش موجودة
            }

            return {
                p: parseInt(event.intHomeScore, 10) || 0,
                c: parseInt(event.intAwayScore, 10) || 0,
                status: event.strStatus || ""
            };

        } catch (err) {
            return null; // فشل الاتصال أو منع CORS، هنكمل بالمحاكاة
        }
    }

    function pollRealApi() {

        apiIntervalId = setInterval(async () => {

            const real = await fetchRealScore();
            if (!real) return; // ابقى في وضع المحاكاة

            if (!usingRealApi) {
                // أول مرة نلاقي بيانات حقيقية - نوقف المحاكاة العشوائية ونعتمد على الـ API
                usingRealApi = true;
                if (scoreIntervalId) clearInterval(scoreIntervalId);
                commentator.innerHTML = "📡 متصل ببيانات المباراة الحقيقية";
            }

            if (real.p !== lastScore.p || real.c !== lastScore.c) {
                lastScore = { p: real.p, c: real.c };
                renderScoreboard(real.p, real.c);
                showGoal();
                playGoalSound();
                startConfetti();
            }

        }, API_CONFIG.pollIntervalMs);
    }

    function startLiveMatch() {

        if (scoreIntervalId || commentIntervalId) return; // already running

        // نجرب أول مرة على طول، وبعدين نستمر في المحاولة كل فترة
        fetchRealScore().then((real) => {
            if (real) {
                usingRealApi = true;
                lastScore = { p: real.p, c: real.c };
                renderScoreboard(real.p, real.c);
            }
        });

        pollRealApi();

        scoreIntervalId = setInterval(() => {

            if (usingRealApi) return; // البيانات الحقيقية شغالة، مفيش داعي للمحاكاة

            const scoringTeam = Math.random() > 0.5 ? "p" : "c";
            shots[scoringTeam]++;
            shotsP.innerHTML = shots.p;
            shotsC.innerHTML = shots.c;

            const isGoal = Math.random() > 0.7;

            if (isGoal) {
                const current = getCurrentScore();
                let p = current.p;
                let c = current.c;

                if (scoringTeam === "p") p++; else c++;

                renderScoreboard(p, c);
                showGoal();
                playGoalSound();
                startConfetti();
            } else {
                playMissSound();
                showReplay();
            }

        }, 8000);

        commentIntervalId = setInterval(() => {
            if (!usingRealApi) {
                commentator.innerHTML = comments[Math.floor(Math.random() * comments.length)];
            }
        }, 3000);
    }

    // =============================
    // CONFETTI
    // =============================
    const canvas = document.getElementById("confetti");
    const ctx = canvas.getContext("2d");
    let confettiRunning = false;

    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    const pieces = [];
    const MAX_PIECES = 300;

    function startConfetti() {

        for (let i = 0; i < 150 && pieces.length < MAX_PIECES; i++) {
            pieces.push({
                x: Math.random() * canvas.width,
                y: -20,
                size: 5 + Math.random() * 6,
                speed: 2 + Math.random() * 4,
                color: `hsl(${Math.random() * 360},100%,50%)`,
                life: 0
            });
        }

        if (!confettiRunning) {
            confettiRunning = true;
            animateConfetti();
        }
    }

    function animateConfetti() {

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for (let i = pieces.length - 1; i >= 0; i--) {
            const p = pieces[i];
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x, p.y, p.size, p.size);
            p.y += p.speed;
            p.life++;

            // remove pieces once they've fallen well past the screen for a while
            if (p.y > canvas.height + 40 && p.life > 400) {
                pieces.splice(i, 1);
            } else if (p.y > canvas.height) {
                p.y = -20;
            }
        }

        if (pieces.length > 0) {
            requestAnimationFrame(animateConfetti);
        } else {
            confettiRunning = false;
        }
    }

    // =============================
    // EVENTS
    // =============================
    const goalScreen = document.getElementById("goalScreen");
    const replay = document.getElementById("replay");
    const trophy = document.getElementById("trophyScreen");
    const closeTrophy = document.getElementById("closeTrophy");

    function showGoal() {
        goalScreen.style.display = "flex";
        setTimeout(() => { goalScreen.style.display = "none"; }, 1500);
    }

    function showReplay() {
        replay.style.display = "flex";
        setTimeout(() => { replay.style.display = "none"; }, 1500);
    }

    closeTrophy?.addEventListener("click", () => {
        trophy.style.display = "none";
    });

    // Called once, at full time, to crown a winner and stop the simulation
    function finishMatch() {

        if (scoreIntervalId) clearInterval(scoreIntervalId);
        if (commentIntervalId) clearInterval(commentIntervalId);
        if (apiIntervalId) clearInterval(apiIntervalId);

        const { p, c } = getCurrentScore();

        const trophyText = document.getElementById("trophyText");

        if (p > c) {
            trophyText.innerHTML = "🏆 !مبروك الفوز لمنتخبنا البرتغالى والتأهل لدور 16 وهاردلك لمنتخبنا الكرواتى";
        } else if (c > p) {
            trophyText.innerHTML = "🏆 !مبروك الفوز لمنتخبنا الكرواتى والتـأهل لدور 16 وهاردلك لمنتخبنا البرتغالى";
        } else {
            trophyText.innerHTML = "🤝 تعادل!";
        }

        trophy.style.display = "flex";
        startConfetti();
    }

    // End the simulated match automatically 100 minutes (in fast-forward
    // seconds) after kickoff, so the page doesn't run forever.
    function scheduleFinalWhistle() {
        setTimeout(finishMatch, 100 * 8000);
    }

    const originalStartLiveMatch = startLiveMatch;
    startLiveMatch = function () {
        originalStartLiveMatch();
        scheduleFinalWhistle();
    };

});
