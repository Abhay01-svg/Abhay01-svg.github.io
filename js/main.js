(() => {
  const nav = document.querySelector("#primary-nav");
  const menuButton = document.querySelector(".menu-toggle");
  const projectGrid = document.querySelector("#project-grid");
  const featuredGrid = document.querySelector("#featured-projects");
  const featuredGroup = featuredGrid?.closest(".project-group");
  const projectFilters = document.querySelector("#project-filters");
  const filterEmpty = document.querySelector("#filter-empty");
  const year = document.querySelector("#current-year");

  if (year) year.textContent = String(new Date().getFullYear());

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function renderProject(project) {
    const article = make("article", `project-card reveal${project.featured ? " project-card-featured" : ""}`);
    article.dataset.categories = (project.categories || [project.category]).filter(Boolean).join("|");
    const media = project.image
      ? make("div", "project-media")
      : make("div", "project-media media-pending");

    if (project.image) {
      const image = make("img");
      image.src = project.image;
      image.alt = project.imageAlt;
      image.loading = "lazy";
      image.decoding = "async";
      media.append(image, make("span", "media-caption", project.imageCaption));
    } else {
      const label = make("span", "media-pending-label");
      label.append(make("strong", "", project.name), make("small", "", "No verified preview available"));
      media.append(label);
    }

    const content = make("div", "project-content");
    const topline = make("div", "project-topline");
    const title = make("div", "project-title-row");
    if (project.logo) {
      const logo = make("img", "project-brandmark");
      logo.src = project.logo;
      logo.alt = "";
      logo.loading = "lazy";
      logo.decoding = "async";
      title.append(logo);
    }
    title.append(make("h3", "", project.name));
    topline.append(
      make("span", `project-status ${project.statusClass || ""}`.trim(), project.status),
      make("span", "project-number", project.number),
    );
    content.append(
      topline,
      make("span", "project-category", project.category || "Project"),
      title,
      make("p", "project-description", project.description),
    );
    if (project.statusNote) content.append(make("p", "project-status-note", project.statusNote));
    if (Array.isArray(project.milestones) && project.milestones.length) {
      const milestones = make("ul", "project-milestones");
      milestones.setAttribute("aria-label", `${project.name} model releases`);
      project.milestones.forEach((milestone) => {
        const item = make("li", "project-milestone");
        item.append(
          make("strong", "", milestone.name),
          make("span", `milestone-status ${milestone.statusClass}`, milestone.status),
        );
        milestones.append(item);
      });
      content.append(milestones);
    }

    const tags = make("ul", "project-tags");
    tags.setAttribute("aria-label", `${project.name} technologies`);
    project.technologies.forEach((technology) => tags.append(make("li", "", technology)));
    content.append(tags);

    if (Array.isArray(project.details) && project.details.length) {
      const details = make("details", "project-details");
      details.append(make("summary", "", "Project details"));
      const detailContent = make("div", "project-detail-content");
      project.details.forEach((section) => {
        const detailSection = make("section", "project-detail-section");
        detailSection.append(make("h4", "", section.heading));
        const list = make("ul", "");
        section.items.forEach((item) => list.append(make("li", "", item)));
        detailSection.append(list);
        detailContent.append(detailSection);
      });
      details.append(detailContent);
      content.append(details);
    }

    const footer = make("div", "project-footer");
    const links = Array.isArray(project.links) ? project.links : (
      project.link ? [{ label: project.linkLabel || "View project", url: project.link }] : []
    );
    if (links.length) {
      const linkGroup = make("div", "project-link-group");
      links.forEach((item) => {
        const link = make("a", "project-link");
        link.href = item.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.append(document.createTextNode(item.label), make("span", "", "↗"));
        linkGroup.append(link);
      });
      footer.append(linkGroup);
    } else {
      footer.append(make("span", "project-no-link", "No public project link yet"));
    }
    content.append(footer);
    article.append(media, content);
    return article;
  }

  if (Array.isArray(window.portfolioProjects)) {
    const projects = window.portfolioProjects;
    const featured = projects
      .filter((project) => project.featured)
      .sort((a, b) => (a.featuredOrder || 0) - (b.featuredOrder || 0));
    const gallery = projects.filter((project) => !project.featured);

    if (featuredGrid) featured.forEach((project) => featuredGrid.append(renderProject(project)));
    if (projectGrid) gallery.forEach((project) => projectGrid.append(renderProject(project)));

    if (projectFilters && projectGrid) {
      const allCategories = ["All projects", ...(window.portfolioCategories || [])];
      allCategories.forEach((category, index) => {
        const button = make("button", `filter-button${index === 0 ? " is-active" : ""}`, category);
        button.type = "button";
        button.dataset.category = index === 0 ? "all" : category;
        button.setAttribute("aria-pressed", String(index === 0));
        projectFilters.append(button);
      });

      projectFilters.addEventListener("click", (event) => {
        if (!(event.target instanceof Element)) return;
        const button = event.target.closest("button[data-category]");
        if (!button) return;
        const selected = button.dataset.category;
        const selectedProjects = selected === "all"
          ? gallery
          : projects.filter((project) => (project.categories || [project.category]).includes(selected));
        projectGrid.replaceChildren(...selectedProjects.map(renderProject));
        if (featuredGroup) featuredGroup.hidden = selected !== "all";
        const visibleCount = selectedProjects.length;
        projectFilters.querySelectorAll("button[data-category]").forEach((filter) => {
          const active = filter === button;
          filter.classList.toggle("is-active", active);
          filter.setAttribute("aria-pressed", String(active));
        });
        if (filterEmpty) filterEmpty.hidden = visibleCount > 0;
      });
    }
  }

  const closeMenu = () => {
    if (!nav || !menuButton) return;
    nav.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
  };

  if (menuButton && nav) {
    menuButton.addEventListener("click", () => {
      const isExpanded = menuButton.getAttribute("aria-expanded") === "true";
      menuButton.setAttribute("aria-expanded", String(!isExpanded));
      nav.classList.toggle("is-open", !isExpanded);
    });
    nav.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("a")) closeMenu();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeMenu();
        menuButton.focus();
      }
    });
  }

  const revealItems = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver((entries, currentObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          currentObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }
})();
