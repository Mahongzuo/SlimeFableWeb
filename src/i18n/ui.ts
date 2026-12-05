import {LOCALES, locale, localeLabel} from './locale';

/** Language control. Option names stay in their own language so the control is findable either way. */
export function languageField() {
  const current = locale();
  const options = LOCALES.map(id => `<option value="${id}"${id === current ? ' selected' : ''}>${localeLabel(id)}</option>`).join('');
  return `<label class="home-locale" data-i18n-skip>语言 / Language <select data-locale>${options}</select></label>`;
}
