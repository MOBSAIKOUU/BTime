export function createSettingsView({ document, timerPanel, timerDisplay }) {
  // Settings Menu & Toggles
  const menuToggle = document.getElementById('menuToggle');
  const settingsMenu = document.getElementById('settingsMenu');
  const inspectionToggle = document.getElementById('inspectionToggle');
  const holdToStartToggle = document.getElementById('holdToStartToggle');
  const manualTimeToggle = document.getElementById('manualTimeToggle');
  const hideTimeToggle = document.getElementById('hideTimeToggle');
  const colorPaletteSelect = document.getElementById('colorPaletteSelect');
  const paletteEditionTag = document.getElementById('paletteEditionTag');

  function applyTheme(colorPalette) {
    document.body.classList.toggle('dark-mode',
      ['night', 'spidey', 'tuxedo', 'oilspill', 'sunrise', 'shibuya', 'halloween', 'purple-mango', 'conan-blue'].includes(colorPalette));
    document.body.dataset.palette = colorPalette;
    if (colorPaletteSelect) colorPaletteSelect.value = colorPalette;
    if (paletteEditionTag) {
      const editionLabels = {
        'spidey': "L4E's Signature",
        'purple-mango': "Kyu's Signature",
        'milk-stick': "Trish's Signature",
        'conan-blue': "Shin's Signature",
      };
      paletteEditionTag.hidden = !editionLabels[colorPalette];
      paletteEditionTag.textContent = editionLabels[colorPalette] || '';
    }
  }

  function closeSettingsMenu(restoreTimerFocus = false) {
    if (!settingsMenu || !menuToggle) {
      return;
    }

    settingsMenu.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');

    if (settingsMenu.contains(document.activeElement) || document.activeElement === menuToggle) {
      document.activeElement.blur();
    }

    if (restoreTimerFocus && timerPanel) {
      timerPanel.focus({ preventScroll: true });
    }
  }

  function bindMenu(saveThemePreference) {
    // Palette Selector Change
    if (colorPaletteSelect) {
      colorPaletteSelect.addEventListener('change', () => {
        const palette = colorPaletteSelect.value;
        saveThemePreference(palette);
        applyTheme(palette);
      });
    }

    // Settings Menu Dropdown Toggle
    if (menuToggle && settingsMenu) {
      menuToggle.addEventListener('click', () => {
        settingsMenu.hidden = !settingsMenu.hidden;
        menuToggle.setAttribute('aria-expanded', String(!settingsMenu.hidden));
        if (settingsMenu.hidden) {
          menuToggle.blur();
        }
      });

      document.addEventListener('click', (event) => {
        if (!event.target.closest('.menu')) {
          closeSettingsMenu();
        }
      });
    }
  }

  function bindToggle(toggle, { enabled, onChange }) {
    if (!toggle) return;
    toggle.checked = enabled;
    toggle.addEventListener('change', () => onChange(toggle.checked));
  }

  function bindTimerSettings({ inspection, holdDelay, hideTime, manualEntry }) {
    bindToggle(inspectionToggle, inspection);
    bindToggle(holdToStartToggle, holdDelay);
    bindToggle(hideTimeToggle, hideTime);
    bindToggle(manualTimeToggle, manualEntry);
  }
  return { applyTheme, closeSettingsMenu, bindMenu, bindTimerSettings, isMenuOpen: () => Boolean(settingsMenu && !settingsMenu.hidden) };
}
