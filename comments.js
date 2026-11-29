(() => {
  'use strict';

  const configuredEndpoint = document.currentScript?.dataset.endpoint;
  if (!configuredEndpoint) return;
  let service;
  try {
    service = new URL(configuredEndpoint, location.href);
  } catch {
    return;
  }
  if (!['https:', 'http:'].includes(service.protocol)) return;

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  async function request(url, options) {
    const response = await fetch(url, {credentials: 'omit', ...options});
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw Error(payload.error || 'Please try again.');
    }
    return response.json();
  }

  function render(recipeId) {
    const endpoint = new URL(service);
    endpoint.searchParams.set('recipe', recipeId);
    const section = element('section');
    section.className = 'recipe-comments';
    const heading = element('h2', 'Comments');
    heading.id = 'recipe-comments-heading';
    section.setAttribute('aria-labelledby', heading.id);

    const contents = element('div');
    const loading = element('p', 'Loading comments…');
    loading.className = 'comment-message';
    contents.append(loading);

    const form = element('form');
    const name = element('input');
    name.id = 'comment-name';
    name.name = 'name';
    name.autocomplete = 'name';
    name.maxLength = 80;
    name.required = true;
    const nameLabel = element('label', 'Name');
    nameLabel.htmlFor = name.id;

    const body = element('textarea');
    body.id = 'comment-body';
    body.name = 'comment';
    body.rows = 4;
    body.maxLength = 1500;
    body.required = true;
    const bodyLabel = element('label', 'Comment');
    bodyLabel.htmlFor = body.id;

    const submit = element('button', 'Post comment');
    submit.type = 'submit';
    submit.className = 'button';
    const status = element('p', 'Your name and comment will be visible to anyone.');
    status.setAttribute('role', 'status');
    status.className = 'comment-message';
    form.append(nameLabel, name, bodyLabel, body, submit, status);
    const more = element('button', 'Show earlier comments');
    more.type = 'button';
    more.className = 'button secondary';
    more.hidden = true;
    section.append(heading, contents, more, form);

    let next = null;
    let visible = [];
    function showComments() {
      if (!visible.length) {
        contents.replaceChildren(element('p', 'No comments yet.'));
        return;
      }
      const list = element('ul');
      list.className = 'comment-list';
      for (const comment of visible) {
        const item = element('li');
        item.append(element('strong', comment.name), element('p', comment.comment));
        list.append(item);
      }
      contents.replaceChildren(list);
    }

    // Load only after the visitor opens a recipe. The recipe renders independently.
    let refresh = 0;
    async function loadComments(before = null) {
      const current = ++refresh;
      const url = new URL(endpoint);
      if (before !== null) url.searchParams.set('before', String(before));
      more.disabled = true;
      try {
        const result = await request(url);
        if (current !== refresh) return;
        visible = before === null ? result.comments : [...visible, ...result.comments];
        next = result.next;
        more.hidden = next === null;
        showComments();
      } catch {
        if (current !== refresh) return;
        if (before === null) contents.replaceChildren(element('p', 'Comments are temporarily unavailable.'));
        else status.textContent = 'Earlier comments could not load. Try again.';
      } finally {
        if (current === refresh) more.disabled = false;
      }
    }
    more.addEventListener('click', () => loadComments(next));
    loadComments();

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submit.disabled) return;
      const comment = {name: name.value.trim(), comment: body.value.trim()};
      if (!comment.name || !comment.comment) {
        status.textContent = 'Enter both your name and a comment.';
        return;
      }
      submit.disabled = true;
      status.textContent = 'Posting…';
      try {
        await request(endpoint, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(comment),
        });
        if (body.value.trim() === comment.comment) body.value = '';
        status.textContent = 'Comment posted.';
        await loadComments();
      } catch (error) {
        status.textContent = 'Could not post. ' + error.message;
      } finally {
        submit.disabled = false;
      }
    });

    return section;
  }

  window.CookbookComments = {render};
})();
