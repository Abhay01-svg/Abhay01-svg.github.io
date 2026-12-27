(() => {
  const nav = document.querySelector("#primary-nav");
  const menuButton = document.querySelector(".menu-toggle");
  const projectGrid = document.querySelector("#project-grid");
  const year = document.querySelector("#current-year");

  if (year) year.textContent = String(new Date().getFullYear());

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function renderProject(project) {
    const article = make("article", "project-card reveal");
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
      label.append(make("strong", "", project.name), make("small", "", "Project preview not provided"));
      media.append(label);
    }

    const content = make("div", "project-content");
    const topline = make("div", "project-topline");
    topline.append(
      make("span", `project-status ${project.statusClass}`.trim(), project.status),
      make("span", "project-number", project.number),
    );
    content.append(topline, make("h3", "", project.name), make("p", "project-description", project.description));

    const tags = make("ul", "project-tags");
    tags.setAttribute("aria-label", `${project.name} technologies`);
    project.technologies.forEach((technology) => tags.append(make("li", "", technology)));
    content.append(tags);

    const footer = make("div", "project-footer");
    if (project.link) {
      const link = make("a", "project-link");
      link.href = project.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.append(document.createTextNode(project.linkLabel), make("span", "", "↗"));
      footer.append(link);
    } else {
      footer.append(make("span", "project-no-link", "Project link not provided"));
    }
    footer.append(make("span", "project-number", "Project"));
    content.append(footer);
    article.append(media, content);
    return article;
  }

  if (projectGrid && Array.isArray(window.portfolioProjects)) {
    window.portfolioProjects.forEach((project) => projectGrid.append(renderProject(project)));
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
