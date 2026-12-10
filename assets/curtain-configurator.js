if (!customElements.get('curtain-configurator')) {
  class CurtainConfigurator extends HTMLElement {
    connectedCallback() {
      if (this.controller) return;

      this.controller = new AbortController();
      this.isSubmitting = false;
      this.selectedVariant = null;
      this.selectedRule = null;

      this.cacheElements();

      try {
        this.loadData();
        this.validateConfiguration();
        this.prepareDropOptions();
        this.bindEvents();
        this.updateConfiguration();
      } catch (error) {
        console.error('Curtain configurator:', error);

        this.setStatus(
          'Product configuration is currently unavailable.',
          true
        );

        this.addButton.disabled = true;
      }
    }

    disconnectedCallback() {
      this.controller?.abort();
      this.controller = null;
    }

    /* Cache DOM elements */

    cacheElements() {
      this.form = this.querySelector('[data-curtain-form]');
      this.widthInput = this.querySelector('[data-width-input]');
      this.dropInput = this.querySelector('[data-drop-input]');

      this.fabricInputs = [
        ...this.querySelectorAll('[data-fabric-input]')
      ];

      this.fabricLabel = this.querySelector(
        '[data-selected-fabric]'
      );

      this.priceElement = this.querySelector(
        '[data-curtain-price]'
      );

      this.addButton = this.querySelector(
        '[data-add-to-cart]'
      );

      this.buttonLabel = this.querySelector(
        '[data-button-label]'
      );

      this.buttonPrice = this.querySelector(
        '[data-button-price]'
      );

      this.widthError = this.querySelector(
        '[data-width-error]'
      );

      this.formStatus = this.querySelector(
        '[data-form-status]'
      );
    }

    /* Read Shopify Liquid JSON */

    readJSON(selector) {
      const element = this.querySelector(selector);

      if (!element) {
        throw new Error(`Missing data: ${selector}`);
      }

      return JSON.parse(element.textContent);
    }

    loadData() {
      this.pricingRules = this.readJSON(
        '[data-pricing-rules]'
      );

      this.variants = this.readJSON(
        '[data-product-variants]'
      );

      this.optionNames = this.readJSON(
        '[data-product-options]'
      );

      const tierData = this.readJSON(
        '[data-drop-pricing-tiers]'
      );

      this.dropPricingTiers =
        typeof tierData === 'string'
          ? JSON.parse(tierData)
          : tierData;

      this.currency = this.dataset.currency;

      this.optionIndexes = {
        color: this.optionNames.indexOf('Color'),
        drop: this.optionNames.indexOf('Drop'),
        panels: this.optionNames.indexOf('Fabric Panels')
      };

      this.pricingRules.sort(
        (a, b) => a.min_width - b.min_width
      );
    }

    /* Validate merchant configuration */

    validateConfiguration() {
      if (
        !Array.isArray(this.pricingRules) ||
        !this.pricingRules.length
      ) {
        throw new Error('No pricing rules found.');
      }

      if (
        !Array.isArray(this.variants) ||
        !this.variants.length
      ) {
        throw new Error('No product variants found.');
      }

      if (
        Object.values(this.optionIndexes)
          .some(index => index < 0)
      ) {
        throw new Error('Required product options are missing.');
      }

      if (!this.fabricInputs.length) {
        throw new Error('No fabric swatches configured.');
      }

      this.pricingRules.forEach((rule, index) => {
        const values = [
          rule.min_width,
          rule.max_width,
          rule.panels_required,
          rule.base_price,
          rule.price_per_drop_tier
        ];

        if (
          values.some(
            value =>
              typeof value !== 'number' ||
              !Number.isFinite(value)
          )
        ) {
          throw new Error('Invalid pricing rule values.');
        }

        if (
          !Number.isInteger(rule.min_width) ||
          !Number.isInteger(rule.max_width) ||
          !Number.isInteger(rule.panels_required) ||
          rule.min_width <= 0 ||
          rule.min_width > rule.max_width ||
          rule.panels_required <= 0 ||
          rule.base_price < 0 ||
          rule.price_per_drop_tier < 0
        ) {
          throw new Error('Invalid pricing tier.');
        }

        const previousRule = this.pricingRules[index - 1];

        if (
          previousRule &&
          rule.min_width !== previousRule.max_width + 1
        ) {
          throw new Error(
            'Pricing tiers contain gaps or overlapping widths.'
          );
        }
      });

      this.minWidth = Math.min(
        ...this.pricingRules.map(rule => rule.min_width)
      );

      this.maxWidth = Math.max(
        ...this.pricingRules.map(rule => rule.max_width)
      );

      this.widthInput.min = this.minWidth;
      this.widthInput.max = this.maxWidth;

      if (
        !this.dropPricingTiers ||
        typeof this.dropPricingTiers !== 'object'
      ) {
        throw new Error('Invalid drop pricing configuration.');
      }

      [...this.dropInput.options].forEach(option => {
        const multiplier =
          this.dropPricingTiers[option.value];

        if (
          typeof multiplier !== 'number' ||
          !Number.isFinite(multiplier) ||
          multiplier < 0
        ) {
          throw new Error(
            `Missing pricing tier for drop ${option.value}.`
          );
        }
      });
    }

    /* Sort drop options numerically */

    prepareDropOptions() {
      const options = [...this.dropInput.options];

      if (!options.length) {
        throw new Error('No drop options found.');
      }

      options.sort(
        (a, b) => Number(a.value) - Number(b.value)
      );

      this.dropInput.replaceChildren(...options);
      this.dropInput.selectedIndex = 0;

      this.widthInput.value = this.minWidth;

      if (!this.fabricInputs.some(input => input.checked)) {
        this.fabricInputs[0].checked = true;
      }
    }

    /* Register events */

    bindEvents() {
      const options = {
        signal: this.controller.signal
      };

      this.widthInput.addEventListener(
        'input',
        () => this.updateConfiguration(),
        options
      );

      this.dropInput.addEventListener(
        'change',
        () => this.updateConfiguration(),
        options
      );

      this.fabricInputs.forEach(input => {
        input.addEventListener(
          'change',
          () => this.updateConfiguration(),
          options
        );
      });

      this.form.addEventListener(
        'submit',
        event => this.handleAddToCart(event),
        options
      );
    }

    /* Read customer selections */

    getSelections() {
      const selectedFabric = this.fabricInputs.find(
        input => input.checked
      );

      return {
        fabric: selectedFabric?.value || '',
        width: Number(this.widthInput.value),
        drop: this.dropInput.value
      };
    }

    /* Validate customer width */

    validateWidth(width) {
      if (
        this.widthInput.value.trim() === '' ||
        !Number.isInteger(width)
      ) {
        return 'Please enter a valid whole-number width.';
      }

      if (
        width < this.minWidth ||
        width > this.maxWidth
      ) {
        return (
          `Width must be between ${this.minWidth} ` +
          `and ${this.maxWidth} cm.`
        );
      }

      return '';
    }

    /* Find matching Metaobject pricing rule */

    getPricingRule(width) {
      return this.pricingRules.find(rule => {
        return (
          width >= rule.min_width &&
          width <= rule.max_width
        );
      });
    }

    /* Calculate price using configured data */

    calculatePrice(rule, drop) {
      const multiplier = this.dropPricingTiers[drop];

      const components = [
        {
          amount: rule.base_price,
          multiplier: 1
        },
        {
          amount: rule.price_per_drop_tier,
          multiplier: multiplier
        }
      ];

      return components.reduce(
        (total, component) => {
          return (
            total +
            Math.round(component.amount * 100) *
              component.multiplier
          );
        },
        0
      );
    }

    /* Resolve actual Shopify variant */

    findVariant(fabric, drop, panels) {
      return this.variants.find(variant => {
        return (
          variant.options[this.optionIndexes.color] ===
            fabric &&

          variant.options[this.optionIndexes.drop] ===
            String(drop) &&

          variant.options[this.optionIndexes.panels] ===
            String(panels)
        );
      });
    }

    /* Format Shopify monetary values */

    formatMoney(amount) {
      return new Intl.NumberFormat(
        document.documentElement.lang || 'en',
        {
          style: 'currency',
          currency: this.currency,
          minimumFractionDigits: 2,
          maximumFractionDigits: 2
        }
      ).format(amount / 100);
    }

    /* Display width validation */

    setWidthError(message = '') {
      this.widthError.textContent = message;

      this.widthInput.setAttribute(
        'aria-invalid',
        message ? 'true' : 'false'
      );
    }

    /* Display form status */

    setStatus(message = '', isError = false) {
      this.formStatus.textContent = message;

      this.formStatus.style.color = isError
        ? '#b42318'
        : '#16794a';
    }

    /* Disable invalid configuration */

    disableConfiguration(message = '') {
      this.selectedVariant = null;
      this.selectedRule = null;

      this.addButton.disabled = true;
      this.buttonLabel.textContent = 'Add to Cart';

      this.priceElement.textContent = '—';
      this.buttonPrice.textContent = '—';

      if (message) {
        this.setStatus(message, true);
      }
    }

    /* Main configurator update */

    updateConfiguration() {
      if (this.isSubmitting) return;

      const { fabric, width, drop } =
        this.getSelections();

      this.fabricLabel.textContent =
        fabric || 'Select fabric';

      this.setStatus('');
      this.setWidthError('');

      const widthError = this.validateWidth(width);

      if (widthError) {
        this.setWidthError(widthError);
        this.disableConfiguration();
        return;
      }

      const rule = this.getPricingRule(width);

      if (!rule) {
        this.disableConfiguration(
          'No pricing rule found for this width.'
        );
        return;
      }

      const calculatedPrice = this.calculatePrice(
        rule,
        drop
      );

      const variant = this.findVariant(
        fabric,
        drop,
        rule.panels_required
      );

      if (!variant) {
        this.disableConfiguration(
          'This configuration is unavailable.'
        );
        return;
      }

      /* Prevent displayed and cart price mismatches */

      if (variant.price !== calculatedPrice) {
        console.error('Curtain pricing mismatch:', {
          calculatedPrice,
          variantPrice: variant.price,
          variantId: variant.id
        });

        this.disableConfiguration(
          'Pricing is temporarily unavailable.'
        );

        return;
      }

      this.selectedRule = rule;
      this.selectedVariant = variant;

      const formattedPrice = this.formatMoney(
        calculatedPrice
      );

      this.priceElement.textContent = formattedPrice;
      this.buttonPrice.textContent = formattedPrice;

      this.buttonLabel.textContent = variant.available
        ? 'Add to Cart'
        : 'Sold Out';

      this.addButton.disabled = !variant.available;
    }

    /* Lock form during cart request */

    setLoading(isLoading) {
      this.isSubmitting = isLoading;

      this.widthInput.disabled = isLoading;
      this.dropInput.disabled = isLoading;

      this.fabricInputs.forEach(input => {
        input.disabled = isLoading;
      });

      this.addButton.disabled = isLoading;

      this.addButton.setAttribute(
        'aria-busy',
        String(isLoading)
      );

      this.buttonLabel.textContent = isLoading
        ? 'Adding...'
        : 'Add to Cart';
    }

    /* Shopify Ajax Add to Cart */

    async handleAddToCart(event) {
      event.preventDefault();

      if (this.isSubmitting) return;

      this.updateConfiguration();

      if (
        !this.selectedVariant ||
        !this.selectedRule ||
        !this.selectedVariant.available
      ) {
        return;
      }

      const { width, drop } = this.getSelections();

      const variant = this.selectedVariant;
      const rule = this.selectedRule;

      const cartDrawer = document.querySelector(
        'cart-drawer'
      );

      const cartNotification = document.querySelector(
        'cart-notification'
      );

      const cartComponent =
        cartDrawer || cartNotification;

      const sections =
        typeof cartComponent?.getSectionsToRender ===
          'function'
          ? cartComponent
              .getSectionsToRender()
              .map(section => section.id)
          : [];

      const payload = {
        id: variant.id,
        quantity: 1,

        properties: {
          Width: `${width} cm`,
          Drop: `${drop} cm`,
          _fabric_panels: String(rule.panels_required)
        }
      };

      if (sections.length) {
        payload.sections = sections;
        payload.sections_url = window.location.pathname;
      }

      const root = window.Shopify?.routes?.root || '/';

      const cartAddUrl =
        window.routes?.cart_add_url ||
        `${root}cart/add.js`;

      this.setLoading(true);
      this.setStatus('');

      let itemAdded = false;

      try {
        const response = await fetch(cartAddUrl, {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },

          body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (!response.ok || result.status) {
          throw new Error(
            result.description ||
            result.message ||
            'Unable to add product to cart.'
          );
        }

        itemAdded = true;

        if (
          cartComponent &&
          result.sections &&
          typeof cartComponent.renderContents ===
            'function'
        ) {
          const sectionsValid = sections.every(
            sectionId =>
              typeof result.sections[sectionId] ===
              'string'
          );

          if (!sectionsValid) {
            window.location.assign(`${root}cart`);
            return;
          }

          cartComponent.setActiveElement?.(
            this.addButton
          );

          cartComponent.classList.remove('is-empty');

          cartComponent.renderContents(result);

          if (typeof publish === 'function' &&
              typeof PUB_SUB_EVENTS !== 'undefined') {
            publish(PUB_SUB_EVENTS.cartUpdate, {
              source: 'curtain-configurator',
              productVariantId: variant.id,
              cartData: result
            });
          }
        } else {
          window.location.assign(`${root}cart`);
          return;
        }
      } catch (error) {
        console.error('Curtain cart error:', error);

        if (itemAdded) {
          window.location.assign(`${root}cart`);
          return;
        }

        this.setLoading(false);
        this.updateConfiguration();

        this.setStatus(
          error.message || 'Something went wrong.',
          true
        );

        return;
      }

      this.setLoading(false);
      this.updateConfiguration();

      this.setStatus(
        'Your custom curtain has been added to cart.'
      );
    }
  }

  customElements.define(
    'curtain-configurator',
    CurtainConfigurator
  );
}