(() => {
  const CACHE_KEY = "portfolio-hf-catalog-v1";
  const ATTEMPT_KEY = "portfolio-hf-last-attempt-v1";
  const FAILURE_KEY = "portfolio-hf-last-failure-v1";
  const CACHE_TTL = 12 * 60 * 60 * 1000;
  const AUTO_RETRY_DELAY = 24 * 60 * 60 * 1000;
  const MANUAL_RETRY_DELAY = 15 * 60 * 1000;
  const API_TIMEOUT = 8000;
  const BACKUP_MODELS = "data/hf-models.json";
  const BACKUP_DATASETS = "data/hf-datasets.json";

  const modelList = document.querySelector("#hf-models-list");
  const datasetList = document.querySelector("#hf-datasets-list");
  const modelStatus = document.querySelector("#hf-model-status");
  const datasetStatus = document.querySelector("#hf-dataset-status");
  const modelCount = document.querySelector("#hf-model-count");
  const datasetCount = document.querySelector("#hf-dataset-count");
  const modelSync = document.querySelector("#hf-model-sync");
  const datasetSync = document.querySelector("#hf-dataset-sync");
  const apiStatus = document.querySelector("#hf-api-status");
  const refreshButton = document.querySelector("#hf-refresh");
  const architecturePanel = document.querySelector("#arka-architecture");

  const state = {
    backups: { models: [], datasets: [] },
    cached: { models: null, datasets: null },
    attemptAt: 0,
    busy: false,
  };

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function readStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      return false;
    }
    return true;
  }

  function clearStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      return false;
    }
    return true;
  }

  function readCatalogCache() {
    try {
      const value = JSON.parse(readStorage(CACHE_KEY) || "null");
      if (!value || typeof value !== "object") return null;
      return value;
    } catch {
      return null;
    }
  }

  async function loadBackup(path, key) {
    const response = await fetch(path, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Could not load local ${key} backup (${response.status}).`);
    const json = await response.json();
    return Array.isArray(json[key]) ? json[key] : [];
  }

  function repoName(id) {
    return String(id || "").split("/").pop() || "Repository";
  }

  function normalizeBackupModel(item) {
    return {
      ...item,
      name: repoName(item.id),
      url: repoUrl(item),
      source: "backup",
    };
  }

  function normalizeBackupDataset(item) {
    return {
      ...item,
      name: repoName(item.id),
      url: repoUrl(item),
      source: "backup",
    };
  }

  function repoUrl(item) {
    if (typeof item.url === "string" && item.url.startsWith("https://huggingface.co/")) return item.url;
    const id = String(item.id || "");
    if (!/^Abhayn01\/[A-Za-z0-9._-]+$/.test(id)) return "";
    return `https://huggingface.co/${id}`;
  }

  function displayDate(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.valueOf())
      ? ""
      : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
  }

  function numberLabel(value) {
    return new Intl.NumberFormat().format(value);
  }

  function parameterCount(item) {
    const direct = item.safetensors?.total ?? item.parameters;
    if (Number.isFinite(direct)) return direct;
    const parts = item.safetensors?.parameters;
    if (!parts || typeof parts !== "object") return null;
    const values = Object.values(parts).filter((value) => Number.isFinite(value));
    return values.length ? values.reduce((total, value) => total + value, 0) : null;
  }

  function inferKind(name, tags, fallback) {
    if (fallback?.kind) return fallback.kind;
    const value = `${name} ${(tags || []).join(" ")}`.toLowerCase();
    if (/lora|adapter/.test(value)) return "LoRA adapter";
    if (/tokenizer/.test(value)) return "Tokenizer asset";
    if (/checkpoint|backup|best-soup/.test(value)) return "Checkpoint";
    if (/grpo/.test(value)) return "GRPO experiment";
    if (/instruction|sft|instruct|evalaligned/.test(value)) return "Fine-tuned model";
    if (/base/.test(value)) return "Base model";
    if (/experimental|multilingual|pretrain|mini/.test(value)) return "Experimental variant";
    return "Model repository";
  }

  function inferGeneration(name, fallback) {
    if (fallback?.generation) return fallback.generation;
    const version = String(name).match(/v(\d+)/i);
    if (!version) return "Other ARKA research";
    const number = Number(version[1]);
    if (number === 1) return "ARKA V1";
    if (number === 2) return "ARKA V2";
    if (number === 3) return "ARKA V3";
    return "ARKA V3 / experimental";
  }

  function normalizeModel(item, fallbackById) {
    const id = item.id || item.modelId || "";
    const fallback = fallbackById.get(id.toLowerCase());
    const tags = Array.isArray(item.tags) ? item.tags.map((tag) => (
      typeof tag === "string" ? tag : tag?.tag || ""
    )).filter(Boolean) : [];
    const config = item.config || item.transformersInfo?.config || {};
    const architecture = {
      modelType: config.model_type || "",
      layers: config.num_hidden_layers,
      hiddenSize: config.hidden_size,
      attentionHeads: config.num_attention_heads,
      keyValueHeads: config.num_key_value_heads,
      contextLength: config.max_position_embeddings,
      architectures: Array.isArray(config.architectures) ? config.architectures : [],
    };
    const hasArchitecture = Object.values(architecture).some((value) => (
      Array.isArray(value) ? value.length > 0 : value !== "" && value !== undefined
    ));
    const parameters = parameterCount(item);
    return {
      id,
      name: repoName(id),
      url: repoUrl({ id }),
      generation: inferGeneration(repoName(id), fallback),
      kind: inferKind(repoName(id), tags, fallback),
      task: item.pipeline_tag || item.task || "",
      library: item.library_name || item.cardData?.library_name || "",
      tags,
      downloads: Number.isFinite(item.downloads) ? item.downloads : null,
      lastModified: item.lastModified || item.createdAt || "",
      parameterCount: Number.isFinite(parameters) ? parameters : null,
      architecture: hasArchitecture ? architecture : null,
      source: "api",
    };
  }

  function collectSplitRows(cardData) {
    const info = cardData?.dataset_info || {};
    const splits = info.splits || info.config?.splits;
    if (!splits || typeof splits !== "object") return null;
    const rows = Object.values(splits)
      .map((split) => split?.num_examples)
      .filter((count) => Number.isFinite(count));
    return rows.length ? rows.reduce((total, count) => total + count, 0) : null;
  }

  function normalizeDataset(item) {
    const id = item.id || item.datasetId || "";
    const cardData = item.cardData && typeof item.cardData === "object" ? item.cardData : {};
    const tags = Array.isArray(item.tags) ? item.tags.filter((tag) => typeof tag === "string") : [];
    const language = Array.isArray(cardData.language) ? cardData.language.join(", ") : (
      typeof cardData.language === "string" ? cardData.language : ""
    );
    const formats = tags
      .filter((tag) => /^(format|task_categories|language):/.test(tag))
      .slice(0, 5);
    return {
      id,
      name: repoName(id),
      url: repoUrl({ id }),
      purpose: typeof cardData.description === "string" ? cardData.description.trim() : "",
      language,
      format: formats,
      rows: collectSplitRows(cardData),
      tags,
      downloads: Number.isFinite(item.downloads) ? item.downloads : null,
      lastModified: item.lastModified || item.createdAt || "",
      source: "api",
    };
  }

  function infoLine(label, value) {
    if (value === null || value === undefined || value === "") return null;
    return make("p", "hf-meta-line", `${label}: ${value}`);
  }

  function appendTagList(parent, tags) {
    if (!Array.isArray(tags) || !tags.length) return;
    const list = make("ul", "hf-tags");
    tags.slice(0, 6).forEach((tag) => list.append(make("li", "", tag)));
    parent.append(list);
  }

  function renderModelCard(item) {
    const card = make("article", "hf-card");
    const top = make("div", "hf-card-top");
    top.append(
      make("span", "hf-kind", item.kind || "Model repository"),
      make("span", "hf-generation", item.generation || "ARKA research"),
    );
    card.append(top, make("h4", "", item.name));
    const link = make("a", "hf-repo-link", "Open model repository");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.append(make("span", "", "↗"));
    card.append(link);

    const metadata = make("div", "hf-metadata");
    const task = infoLine("Task", item.task);
    const library = infoLine("Library", item.library);
    const downloads = Number.isFinite(item.downloads)
      ? infoLine("Downloads", numberLabel(item.downloads))
      : null;
    const updated = displayDate(item.lastModified)
      ? infoLine("Updated", displayDate(item.lastModified))
      : null;
    const params = Number.isFinite(item.parameterCount)
      ? infoLine("Parameters", numberLabel(item.parameterCount))
      : null;
    [task, library, downloads, updated, params].filter(Boolean).forEach((line) => metadata.append(line));
    if (metadata.childElementCount) card.append(metadata);
    appendTagList(card, item.tags);
    return card;
  }

  function renderModels(models, syncDate) {
    if (!modelList) return;
    modelList.replaceChildren();
    if (modelSync) modelSync.textContent = `Last successful sync: ${displayDate(syncDate) || "not recorded"}`;
    if (!models.length) {
      modelList.append(make("p", "catalog-empty", "No model repositories are listed in the saved or live inventory."));
      if (modelCount) modelCount.textContent = "0 model repositories";
      renderArkaArchitecture(null);
      return;
    }

    const groups = new Map();
    models.forEach((model) => {
      const generation = model.generation || "Other ARKA research";
      if (!groups.has(generation)) groups.set(generation, []);
      groups.get(generation).push(model);
    });

    for (const [generation, items] of groups) {
      const section = make("section", "hf-generation-group");
      const heading = make("div", "hf-generation-heading");
      heading.append(make("h3", "", generation), make("span", "", `${items.length} repositories`));
      const grid = make("div", "hf-grid");
      items.forEach((item) => {
        if (item.url) grid.append(renderModelCard(item));
      });
      section.append(heading, grid);
      modelList.append(section);
    }

    if (modelCount) modelCount.textContent = `${models.length} model repositories in inventory`;
    const arkaV3 = models.find((item) => item.name.toLowerCase() === "arka-v3");
    renderArkaArchitecture(arkaV3?.architecture || null, arkaV3?.parameterCount ?? null, syncDate);
  }

  function renderArkaArchitecture(architecture, parameters, syncDate) {
    if (!architecturePanel) return;
    const content = make("div", "architecture-copy");
    content.append(make("p", "eyebrow", "ARKA-V3 public configuration"));
    const values = [];
    if (Number.isFinite(parameters)) values.push(["Parameters", numberLabel(parameters)]);
    if (architecture) {
      if (architecture.modelType) values.push(["Model type", architecture.modelType]);
      if (architecture.layers !== undefined) values.push(["Transformer layers", numberLabel(architecture.layers)]);
      if (architecture.hiddenSize !== undefined) values.push(["Hidden size", numberLabel(architecture.hiddenSize)]);
      if (architecture.attentionHeads !== undefined) values.push(["Attention heads", numberLabel(architecture.attentionHeads)]);
      if (architecture.keyValueHeads !== undefined) values.push(["KV heads", numberLabel(architecture.keyValueHeads)]);
      if (architecture.contextLength !== undefined) values.push(["Context length", numberLabel(architecture.contextLength)]);
      if (architecture.architectures?.length) values.push(["Architecture", architecture.architectures.join(", ")]);
    }
    if (!values.length) {
      content.append(make("p", "architecture-note", "No public model configuration was available in the saved metadata. Architecture values are omitted until verifiable."));
    } else {
      const list = make("dl", "architecture-values");
      values.forEach(([label, value]) => {
        list.append(make("dt", "", label), make("dd", "", value));
      });
      content.append(list);
      if (syncDate) content.append(make("p", "architecture-note", `Values returned by Hugging Face metadata · ${displayDate(syncDate)}`));
    }
    architecturePanel.replaceChildren(content);
  }

  function renderDatasetCard(item) {
    const card = make("article", "hf-card dataset-card");
    card.append(make("span", "hf-kind", "Dataset"), make("h4", "", item.name));
    const link = make("a", "hf-repo-link", "Open dataset repository");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.append(make("span", "", "↗"));
    card.append(link);
    const purpose = item.purpose
      ? make("p", "dataset-purpose", item.purpose)
      : make("p", "dataset-purpose metadata-pending", "Purpose not returned in available metadata.");
    card.append(purpose);
    const metadata = make("div", "hf-metadata");
    const language = infoLine("Language", item.language);
    const format = infoLine("Format / task", item.format?.join(", "));
    const rows = Number.isFinite(item.rows) ? infoLine("Rows", numberLabel(item.rows)) : null;
    const downloads = Number.isFinite(item.downloads)
      ? infoLine("Downloads", numberLabel(item.downloads))
      : null;
    const updated = displayDate(item.lastModified)
      ? infoLine("Updated", displayDate(item.lastModified))
      : null;
    [language, format, rows, downloads, updated].filter(Boolean).forEach((line) => metadata.append(line));
    if (metadata.childElementCount) card.append(metadata);
    appendTagList(card, item.tags);
    return card;
  }

  function renderDatasets(datasets, syncDate) {
    if (!datasetList) return;
    datasetList.replaceChildren();
    if (datasetSync) datasetSync.textContent = `Last successful sync: ${displayDate(syncDate) || "not recorded"}`;
    if (!datasets.length) {
      datasetList.append(make("p", "catalog-empty", "No datasets are listed in the saved or live inventory."));
      if (datasetCount) datasetCount.textContent = "0 datasets";
      return;
    }
    datasets.forEach((dataset) => {
      if (dataset.url) datasetList.append(renderDatasetCard(dataset));
    });
    if (datasetCount) datasetCount.textContent = `${datasets.length} datasets in inventory`;
  }

  function setStatus(element, message, kind = "") {
    if (!element) return;
    element.textContent = message;
    element.className = `hf-status${kind ? ` is-${kind}` : ""}`;
  }

  function showCachedStatus(unavailable = false) {
    const modelDate = state.cached.models?.syncedAt;
    const datasetDate = state.cached.datasets?.syncedAt;
    if (modelSync) modelSync.textContent = `Last successful sync: ${displayDate(modelDate) || "not recorded"}`;
    if (datasetSync) datasetSync.textContent = `Last successful sync: ${displayDate(datasetDate) || "not recorded"}`;
    if (apiStatus) {
      const anyLive = Boolean(modelDate || datasetDate);
      apiStatus.textContent = unavailable
        ? "API status: temporarily unavailable"
        : anyLive ? "API status: cached metadata" : "API status: not synchronized";
    }
    const message = unavailable
      ? "Showing cached Hugging Face inventory. Live synchronization is temporarily unavailable."
      : "Showing cached Hugging Face inventory. Live synchronization has not run on this page.";
    setStatus(
      modelStatus,
      message,
      "cached",
    );
    setStatus(
      datasetStatus,
      message,
      "cached",
    );
  }

  function sleep(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  async function fetchAuthorList(kind) {
    const endpoint = kind === "models" ? "models" : "datasets";
    const url = `https://huggingface.co/api/${endpoint}?author=Abhayn01&limit=100`;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), API_TIMEOUT);
      let response;
      try {
        response = await fetch(url, {
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
      } catch (error) {
        const detail = error?.name === "AbortError" ? "request timed out" : "network or DNS access failed";
        throw new Error(`Hugging Face ${endpoint} API ${detail}.`);
      } finally {
        window.clearTimeout(timeout);
      }

      if ((response.status === 429 || response.status >= 500) && attempt === 0) {
        await sleep(1200);
        continue;
      }
      if (!response.ok) throw new Error(`Hugging Face ${endpoint} API returned HTTP ${response.status}.`);
      const result = await response.json();
      if (!Array.isArray(result)) throw new Error(`Hugging Face ${endpoint} API returned an unexpected response.`);
      return result;
    }
    throw new Error(`Hugging Face ${endpoint} API did not recover after one server-error retry.`);
  }

  function fallbackMap(items) {
    return new Map(items.map((item) => [String(item.id).toLowerCase(), item]));
  }

  async function refreshLiveInventory(manual = false) {
    if (state.busy) return;
    const now = Date.now();
    const lastAttempt = Number(readStorage(ATTEMPT_KEY)) || state.attemptAt;
    const cooldown = manual ? MANUAL_RETRY_DELAY : AUTO_RETRY_DELAY;
    if (lastAttempt && now - lastAttempt < cooldown) {
      if (manual) {
        setStatus(modelStatus, "Refresh is rate-limited to once every 15 minutes. Cached data remains available.", "cached");
      }
      return;
    }

    state.busy = true;
    state.attemptAt = now;
    writeStorage(ATTEMPT_KEY, String(now));
    if (refreshButton) refreshButton.disabled = true;
    if (apiStatus) apiStatus.textContent = "API status: synchronizing…";
    if (manual) {
      setStatus(modelStatus, "Refreshing public metadata once; the saved inventory remains available.", "loading");
    }

    const results = await Promise.allSettled([
      fetchAuthorList("models"),
      fetchAuthorList("datasets"),
    ]);
    let updated = false;
    const syncedAt = new Date().toISOString();
    const modelResult = results[0];
    const datasetResult = results[1];

    if (modelResult.status === "fulfilled" && modelResult.value.length > 0) {
      const fallbacks = fallbackMap(state.backups.models);
      const models = modelResult.value
        .map((item) => normalizeModel(item, fallbacks))
        .filter((item) => item.id && item.url);
      if (models.length) {
        state.cached.models = { items: models, syncedAt };
        updated = true;
      }
    }
    if (datasetResult.status === "fulfilled" && datasetResult.value.length > 0) {
      const datasets = datasetResult.value
        .map(normalizeDataset)
        .filter((item) => item.id && item.url);
      if (datasets.length) {
        state.cached.datasets = { items: datasets, syncedAt };
        updated = true;
      }
    }

    if (updated) writeStorage(CACHE_KEY, JSON.stringify(state.cached));
    renderModels(
      state.cached.models?.items || state.backups.models,
      state.cached.models?.syncedAt,
    );
    renderDatasets(
      state.cached.datasets?.items || state.backups.datasets,
      state.cached.datasets?.syncedAt,
    );

    const failed = results
      .map((result, index) => result.status === "rejected" ? (index === 0 ? "models" : "datasets") : "")
      .filter(Boolean);
    const empty = results
      .map((result, index) => result.status === "fulfilled" && result.value.length === 0 ? (index === 0 ? "models" : "datasets") : "")
      .filter(Boolean);

    if (updated) {
      const partial = failed.length > 0 || empty.length > 0;
      if (apiStatus) apiStatus.textContent = partial ? "API status: partial synchronization" : "API status: synchronized";
      if (failed.length) {
        writeStorage(FAILURE_KEY, JSON.stringify({ at: syncedAt }));
      } else {
        clearStorage(FAILURE_KEY);
      }
      const message = partial
        ? "Showing cached Hugging Face inventory. Synchronization was partial; unavailable or empty results did not replace saved entries."
        : "Showing cached Hugging Face inventory. Live metadata synchronization succeeded.";
      setStatus(modelStatus, message, partial ? "cached" : "success");
      setStatus(datasetStatus, message, partial ? "cached" : "success");
    } else {
      const reason = empty.length ? "The API returned an empty list; saved repository entries were retained." : (
        failed.map((kind) => results[kind === "models" ? 0 : 1].reason?.message).filter(Boolean).join(" ")
      );
      writeStorage(FAILURE_KEY, JSON.stringify({ at: syncedAt, message: reason }));
      showCachedStatus(true);
      if (apiStatus) apiStatus.textContent = "API status: temporarily unavailable";
      if (reason) {
        const statusText = `Showing cached Hugging Face inventory. Live synchronization is temporarily unavailable. ${reason}`;
        setStatus(modelStatus, statusText, "cached");
        setStatus(datasetStatus, statusText, "cached");
      }
    }
    state.busy = false;
    if (refreshButton) refreshButton.disabled = false;
  }

  async function boot() {
    const [backupModels, backupDatasets] = await Promise.allSettled([
      loadBackup(BACKUP_MODELS, "models"),
      loadBackup(BACKUP_DATASETS, "datasets"),
    ]);
    state.backups.models = backupModels.status === "fulfilled"
      ? backupModels.value.map(normalizeBackupModel).filter((item) => item.id && item.url)
      : [];
    state.backups.datasets = backupDatasets.status === "fulfilled"
      ? backupDatasets.value.map(normalizeBackupDataset).filter((item) => item.id && item.url)
      : [];
    if (backupModels.status === "rejected") setStatus(modelStatus, backupModels.reason.message, "error");
    if (backupDatasets.status === "rejected") setStatus(datasetStatus, backupDatasets.reason.message, "error");

    const saved = readCatalogCache();
    state.cached.models = saved?.models || null;
    state.cached.datasets = saved?.datasets || null;
    const models = state.cached.models?.items || state.backups.models;
    const datasets = state.cached.datasets?.items || state.backups.datasets;
    renderModels(models, state.cached.models?.syncedAt);
    renderDatasets(datasets, state.cached.datasets?.syncedAt);

    const failure = (() => {
      try {
        return JSON.parse(readStorage(FAILURE_KEY) || "null");
      } catch {
        return null;
      }
    })();
    const lastSuccess = Math.max(
      new Date(state.cached.models?.syncedAt || 0).valueOf() || 0,
      new Date(state.cached.datasets?.syncedAt || 0).valueOf() || 0,
    );
    if (state.cached.models || state.cached.datasets) {
      showCachedStatus(Boolean(failure?.at && new Date(failure.at).valueOf() >= lastSuccess));
    } else {
      const message = failure?.at && Date.now() - new Date(failure.at).valueOf() < AUTO_RETRY_DELAY
        ? "Showing cached Hugging Face inventory. Live synchronization is temporarily unavailable."
        : "Showing saved Hugging Face inventory. No successful live synchronization is recorded.";
      setStatus(modelStatus, message, "cached");
      setStatus(datasetStatus, message, "cached");
      if (failure?.at && apiStatus) apiStatus.textContent = "API status: temporarily unavailable";
    }

    const hasFreshCache = [state.cached.models?.syncedAt, state.cached.datasets?.syncedAt]
      .some((value) => value && Date.now() - new Date(value).valueOf() < CACHE_TTL);
    const lastAttempt = Number(readStorage(ATTEMPT_KEY)) || 0;
    state.attemptAt = lastAttempt;
    if (!hasFreshCache && (!lastAttempt || Date.now() - lastAttempt >= AUTO_RETRY_DELAY) && navigator.onLine) {
      await refreshLiveInventory(false);
    }
  }

  if (refreshButton) {
    refreshButton.addEventListener("click", () => refreshLiveInventory(true));
  }
  boot().catch((error) => {
    showCachedStatus();
    setStatus(modelStatus, `Showing saved inventory. ${error.message}`, "error");
    setStatus(datasetStatus, `Showing saved inventory. ${error.message}`, "error");
  });
})();
