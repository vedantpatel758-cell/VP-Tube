// STEP 1: Add your YouTube API key here
const API_KEY = "AIzaSyBtY4WtuDlkMM8cl902rB7hcb0730OE_ws";
const REGION_CODE = "IN";

// STEP 2: Get HTML elements
const elements = {
    homePage: document.getElementById("homePage"),
    trendingPage: document.getElementById("trendingPage"),
    searchPage: document.getElementById("searchPage"),
    playerPage: document.getElementById("playerPage"),
    subscriptionsPage: document.getElementById("subscriptionsPage"),
    historyPage: document.getElementById("historyPage"),
    watchLaterPage: document.getElementById("watchlaterPage"),
    downloadsPage: document.getElementById("downloadsPage"),
    likedVideosPage: document.getElementById("likedVideosPage"),
    yourVideosPage: document.getElementById("yourVideosPage"),
    yourChannelPage: document.getElementById("yourChannelPage"),
    yourPlaylistPage: document.getElementById("yourPlaylistPage"),
    musicPage: document.getElementById("musicPage"),
    moviesPage: document.getElementById("moviesPage"),
    homeGrid: document.getElementById("homeGrid"),
    trendingGrid: document.getElementById("trendingGrid"),
    searchGrid: document.getElementById("searchGrid"),

    searchForm: document.getElementById("searchForm"),
    searchInput: document.getElementById("searchInput"),
    searchDescription: document.getElementById("searchDescription"),

    notice: document.getElementById("notice"),
    apiStatus: document.getElementById("apiStatus"),
    sidebar: document.getElementById("sidebar"),

    videoPlayer: document.getElementById("videoPlayer"),
    playerTitle: document.getElementById("playerTitle"),
    playerMeta: document.getElementById("playerMeta"),
    recommendationsList: document.getElementById("recommendationsList")
};

// STEP 3: Store video data
const state = {
    homeVideos: [],
    trendingVideos: [],
    searchVideos: [],
    currentPage: "home"
};

// STEP 4: Check API key
function hasApiKey() {
    return (
        API_KEY &&
        !API_KEY.includes("PASTE_YOUR") &&
        API_KEY.trim().length > 10
    );
}

// STEP 5: Display errors and messages
function showNotice(message) {
    elements.notice.innerHTML = message;
    elements.notice.classList.remove("hidden");
}

function hideNotice() {
    elements.notice.classList.add("hidden");
    elements.notice.textContent = "";
}

// STEP 6: Request data from YouTube API
async function apiRequest(endpoint, params = {}) {

    if (!hasApiKey()) {
        throw new Error(
            "Please add your YouTube API key in script.js."
        );
    }

    const url = new URL(
        `https://www.googleapis.com/youtube/v3/${endpoint}`
    );

    Object.entries({
        ...params,
        key: API_KEY
    }).forEach(([key, value]) => {

        if (
            value !== undefined &&
            value !== null &&
            value !== ""
        ) {
            url.searchParams.set(key, value);
        }

    });

    const response = await fetch(url);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data?.error?.message ||
            "YouTube API request failed."
        );
    }

    return data;
}

// STEP 7: Format video views
function formatViews(value) {

    const count = Number(value || 0);

    if (count >= 1000000000) {
        return (count / 1000000000).toFixed(1) + "B views";
    }

    if (count >= 1000000) {
        return (count / 1000000).toFixed(1) + "M views";
    }

    if (count >= 1000) {
        return (count / 1000).toFixed(1) + "K views";
    }

    return count + " views";
}

// STEP 8: Format video duration
function formatDuration(duration = "") {

    const match = duration.match(
        /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/
    );

    if (!match) {
        return "";
    }

    const hours = Number(match[1] || 0);
    const minutes = Number(match[2] || 0);
    const seconds = Number(match[3] || 0);

    if (hours > 0) {
        return (
            hours + ":" +
            String(minutes).padStart(2, "0") + ":" +
            String(seconds).padStart(2, "0")
        );
    }

    return (
        minutes + ":" +
        String(seconds).padStart(2, "0")
    );
}

// STEP 9: Convert API results into video objects
function normalizeVideo(item) {

    const snippet = item.snippet || {};

    const id = typeof item.id === "string"
        ? item.id
        : item.id?.videoId;

    return {
        id: id,
        title: snippet.title || "Untitled video",
        channelTitle: snippet.channelTitle || "Unknown channel",
        channelId: snippet.channelId || "",
        publishedAt: snippet.publishedAt || "",
        description: snippet.description || "",

        thumbnail:
            snippet.thumbnails?.high?.url ||
            snippet.thumbnails?.medium?.url ||
            snippet.thumbnails?.default?.url ||
            "",

        viewCount: item.statistics?.viewCount || "0",
        duration: item.contentDetails?.duration || ""
    };
}

// STEP 10: Get additional video details
async function addVideoDetails(videos) {

    const ids = videos
        .map(video => video.id)
        .filter(Boolean);

    if (ids.length === 0) {
        return videos;
    }

    const data = await apiRequest("videos", {
        part: "snippet,statistics,contentDetails",
        id: ids.join(","),
        maxResults: 50
    });

    const details = new Map(
        data.items.map(item => [item.id, item])
    );

    return videos.map(video => {

        const detail = details.get(video.id);

        if (!detail) {
            return video;
        }

        const detailedVideo = normalizeVideo(detail);

        return {
            ...video,
            ...detailedVideo
        };

    });
}

// STEP 11: Load popular videos on the home page
async function loadPopularVideos() {

    elements.homeGrid.innerHTML = loadingCards(6);

    try {

        const data = await apiRequest("videos", {
            part: "snippet,statistics,contentDetails",
            chart: "mostPopular",
            regionCode: REGION_CODE,
            maxResults: 12
        });

        state.homeVideos = (data.items || [])
            .map(normalizeVideo);

        state.trendingVideos = state.homeVideos;

        renderVideos(
            elements.homeGrid,
            state.homeVideos
        );

        renderVideos(
            elements.trendingGrid,
            state.trendingVideos
        );

        elements.apiStatus.textContent = "API connected";

        hideNotice();

    } catch (error) {

        elements.homeGrid.innerHTML = "";
        elements.trendingGrid.innerHTML = "";

        elements.apiStatus.textContent = "API setup needed";

        showNotice(
            "<strong>Could not load videos.</strong><br>" +
            escapeHtml(error.message) +
            "<br><br>Check your API key, API settings, and quota."
        );

    }
}

// STEP 12: Search YouTube videos
async function searchVideos(query) {

    const cleanQuery = query.trim();

    if (!cleanQuery) {

        navigate("search");

        elements.searchDescription.textContent =
            "Enter a topic in the search bar to discover videos.";

        return;
    }

    navigate("search");

    elements.searchDescription.textContent =
        `Searching YouTube for "${cleanQuery}"...`;

    elements.searchGrid.innerHTML = loadingCards(6);

    hideNotice();

    try {

        const data = await apiRequest("search", {
            part: "snippet",
            type: "video",
            q: cleanQuery,
            maxResults: 12,
            regionCode: REGION_CODE,
            safeSearch: "moderate"
        });

        const results = (data.items || [])
            .map(normalizeVideo)
            .filter(video => video.id);

        state.searchVideos = await addVideoDetails(results);

        elements.searchDescription.textContent =
            `${state.searchVideos.length} results for "${cleanQuery}"`;

        renderVideos(
            elements.searchGrid,
            state.searchVideos
        );

        if (state.searchVideos.length === 0) {

            elements.searchGrid.innerHTML =
                '<p class="empty-state">No videos found. Try another search.</p>';

        }

    } catch (error) {

        elements.searchGrid.innerHTML = "";

        showNotice(
            "<strong>Search failed.</strong><br>" +
            escapeHtml(error.message)
        );

    }
}

// STEP 13: Display video cards
function renderVideos(container, videos) {

    if (!videos.length) {

        container.innerHTML =
            '<p class="empty-state">No videos to show yet.</p>';

        return;
    }

    container.innerHTML = videos.map(video => `

        <article
            class="video-card"
            data-video-id="${escapeHtml(video.id)}"
            tabindex="0"
            role="button"
            aria-label="Play ${escapeHtml(video.title)}"
        >

            <div class="thumbnail-wrap">

                <img
                    src="${escapeHtml(video.thumbnail)}"
                    alt=""
                    loading="lazy"
                >

                ${
                    video.duration
                    ? `<span class="duration-tag">
                        ${escapeHtml(formatDuration(video.duration))}
                       </span>`
                    : ""
                }

            </div>

            <div class="card-info">

                <div class="channel-avatar">
                    ${escapeHtml(
                        (video.channelTitle || "V")
                        .charAt(0)
                        .toUpperCase()
                    )}
                </div>

                <div class="card-copy">

                    <h3>${escapeHtml(video.title)}</h3>

                    <p>${escapeHtml(video.channelTitle)}</p>

                    <p>
                        ${formatViews(video.viewCount)}
                        ${
                            video.publishedAt
                            ? " · " + escapeHtml(
                                formatDate(video.publishedAt)
                            )
                            : ""
                        }
                    </p>

                </div>

            </div>

        </article>

    `).join("");

    container.querySelectorAll(".video-card")
        .forEach(card => {

            const open = () => {
                openVideo(card.dataset.videoId);
            };

            card.addEventListener("click", open);

            card.addEventListener("keydown", event => {

                if (
                    event.key === "Enter" ||
                    event.key === " "
                ) {

                    event.preventDefault();
                    open();

                }

            });

        });
}

// STEP 14: Show recommended videos
function renderRecommendations(videos, currentId) {

    const list = videos
        .filter(video => video.id !== currentId)
        .slice(0, 8);

    elements.recommendationsList.innerHTML =
        list.map(video => `

            <article
                class="recommendation"
                data-video-id="${escapeHtml(video.id)}"
                tabindex="0"
                role="button"
            >

                <img
                    src="${escapeHtml(video.thumbnail)}"
                    alt=""
                    loading="lazy"
                >

                <div>

                    <h3>${escapeHtml(video.title)}</h3>

                    <p>${escapeHtml(video.channelTitle)}</p>

                    <p>${formatViews(video.viewCount)}</p>

                </div>

            </article>

        `).join("");

    elements.recommendationsList
        .querySelectorAll(".recommendation")
        .forEach(card => {

            const open = () => {
                openVideo(card.dataset.videoId);
            };

            card.addEventListener("click", open);

            card.addEventListener("keydown", event => {

                if (
                    event.key === "Enter" ||
                    event.key === " "
                ) {

                    event.preventDefault();
                    open();

                }

            });

        });
}

// STEP 15: Play a video
function openVideo(videoId) {

    if (!videoId) {
        return;
    }

    const allVideos = [
        ...state.homeVideos,
        ...state.trendingVideos,
        ...state.searchVideos
    ];

    const video = allVideos.find(
        item => item.id === videoId
    );

    elements.videoPlayer.src =
        "https://www.youtube-nocookie.com/embed/" +
        encodeURIComponent(videoId) +
        "?autoplay=1&rel=0";

    elements.playerTitle.textContent =
        video?.title || "Now playing";

    elements.playerMeta.textContent = video
        ? `${video.channelTitle} · ${formatViews(video.viewCount)}`
        : "Video provided by YouTube";

    renderRecommendations(allVideos, videoId);

    navigate("player");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// STEP 16: Change pages
function navigate(page) {

    state.currentPage = page;

    ["home", "trending", "search", "player"]
        .forEach(name => {

            elements[`${name}Page`]
                .classList.toggle(
                    "hidden",
                    name !== page
                );

        });

    document.querySelectorAll(".nav-item")
        .forEach(button => {

            button.classList.toggle(
                "active",
                button.dataset.page === page
            );

        });

    elements.sidebar.classList.remove("mobile-open");

    if (page !== "player") {
        elements.videoPlayer.src = "";
    }
}

// STEP 17: Format publication date
function formatDate(dateString) {

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleDateString(
        undefined,
        {
            month: "short",
            day: "numeric",
            year: "numeric"
        }
    );
}

// STEP 18: Protect HTML from special characters
function escapeHtml(value) {

    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({

            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"

        })[character]
    );
}

// STEP 19: Show loading cards
function loadingCards(count) {

    return Array.from(
        { length: count },
        () => `

            <div class="video-card">

                <div class="thumbnail-wrap"></div>

                <div class="card-info">

                    <div class="channel-avatar"></div>

                    <div class="card-copy">

                        <h3>Loading video...</h3>

                        <p>Please wait</p>

                    </div>

                </div>

            </div>

        `
    ).join("");
}

// STEP 20: Connect search form
elements.searchForm.addEventListener(
    "submit",
    event => {

        event.preventDefault();

        searchVideos(elements.searchInput.value);

    }
);

// STEP 21: Connect navigation buttons
document.querySelectorAll("[data-page]")
    .forEach(button => {

        button.addEventListener("click", event => {

            event.preventDefault();

            const page = button.dataset.page;

            navigate(page);

            if (page === "search") {
                elements.searchInput.focus();
            }

            if (
                page === "trending" &&
                state.trendingVideos.length === 0
            ) {

                loadPopularVideos();

            }

        });

    });

// STEP 22: Explore videos button
document.getElementById("exploreButton")
    .addEventListener("click", () => {

        navigate("trending");

        if (state.trendingVideos.length === 0) {
            loadPopularVideos();
        }

    });

// STEP 23: Back button on video player
document.getElementById("backButton")
    .addEventListener("click", () => {

        navigate("home");

    });

// STEP 24: Toggle sidebar
document.getElementById("menuButton")
    .addEventListener("click", () => {

        if (
            window.matchMedia("(max-width: 720px)").matches
        ) {

            elements.sidebar.classList.toggle("mobile-open");

        } else {

            elements.sidebar.classList.toggle("collapsed");

        }

    });

// STEP 25: Start the website
loadPopularVideos();