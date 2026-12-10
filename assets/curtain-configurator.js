<<<<<<< HEAD
class CurtainConfigurator extends HTMLElement {
  connectedCallback() {
    console.log('Curtain Configurator initialized');
  }
}

if (!customElements.get('curtain-configurator')) {
  customElements.define(
    'curtain-configurator',
    CurtainConfigurator
  );
=======
class CurtainConfigurator extends HTMLElement {
  connectedCallback() {
    console.log('Curtain Configurator initialized');
  }
}

if (!customElements.get('curtain-configurator')) {
  customElements.define(
    'curtain-configurator',
    CurtainConfigurator
  );
>>>>>>> c781b65 (Initialize curtain configurator and custom product template)
}