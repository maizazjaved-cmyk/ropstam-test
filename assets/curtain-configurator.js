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
}