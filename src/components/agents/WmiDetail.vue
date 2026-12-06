<template>
  <div class="scroll" :style="{ 'max-height': tabHeight - 10 }">
    <div v-if="!cards.length" class="wmi-empty q-pa-sm">
      {{ $t("agentTabs.assets.noData") }}
    </div>
    <q-card
      v-for="card in cards"
      :key="card.key"
      flat
      bordered
      class="wmi-card q-mb-md"
    >
      <h3 class="wmi-card__title">{{ card.title }}</h3>
      <div class="wmi-grid">
        <dl v-for="(col, ci) in card.columns" :key="ci" class="wmi-col">
          <div v-for="row in col" :key="row.key" class="wmi-row">
            <dt class="wmi-row__label">{{ row.label }}</dt>
            <dd class="wmi-row__value">
              <span class="wmi-row__text">
                <code v-if="row.code" class="wmi-code">{{ row.text }}</code>
                <span v-else :class="{ 'wmi-num': row.numeric }">{{
                  row.text
                }}</span>
              </span>
              <q-btn
                v-if="!row.empty"
                class="wmi-copy"
                size="sm"
                flat
                round
                dense
                icon="content_copy"
                :aria-label="
                  $t('agentTabs.assets.copyField', { field: row.label })
                "
                @click="copyValueToClip(row.text)"
              >
                <q-tooltip>{{ $t("agentTabs.copyToClipboard") }}</q-tooltip>
              </q-btn>
            </dd>
          </div>
        </dl>
      </div>
    </q-card>
  </div>
</template>

<script>
import { copyToClipboard } from "quasar";
import { notifySuccess } from "@/utils/notify";
import {
  flattenInstances,
  instanceTitle,
  formatValue,
  isCodeLike,
  isEmptyValue,
  splitColumns,
} from "@/utils/wmi";
// composition imports
import { computed } from "vue";
import { useStore } from "vuex";
import { useI18n } from "vue-i18n";

export default {
  name: "WmiDetail",
  props: { info: { type: [Array, Object], default: () => [] } },
  setup(props) {
    // setup vuex
    const store = useStore();
    const { t, te } = useI18n();
    const tabHeight = computed(() => store.state.tabHeight);

    function fieldLabel(key) {
      const path = `agentTabs.assets.fields.${key}`;
      return te(path) ? t(path) : key;
    }

    const cards = computed(() => {
      const bool = { yes: t("common.yes"), no: t("common.no") };
      return flattenInstances(props.info).map((obj, idx) => {
        const rows = Object.entries(obj).map(([k, v]) => {
          const text = formatValue(v, bool);
          return {
            key: k,
            label: fieldLabel(k),
            text,
            empty: isEmptyValue(v),
            code: isCodeLike(text),
            numeric: typeof v === "number",
          };
        });
        return {
          key: idx,
          title: instanceTitle(obj, idx),
          columns: splitColumns(rows),
        };
      });
    });

    function copyValueToClip(val) {
      copyToClipboard(val).then(() => {
        notifySuccess(t("common.copiedToClipboard"));
      });
    }

    return {
      tabHeight,
      cards,
      copyValueToClip,
    };
  },
};
</script>

<style lang="sass" scoped>
.wmi-card
  padding: 16px 20px 8px
  background: #FFFFFF

.wmi-card__title
  margin: 0 0 4px
  padding-bottom: 8px
  border-bottom: 1px solid #E5E7EB
  font-size: 0.95rem
  font-weight: 700
  line-height: 1.4
  letter-spacing: normal
  color: #111827
  overflow-wrap: anywhere

.wmi-grid
  display: grid
  grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr))
  column-gap: 32px

.wmi-col
  margin: 0
  min-width: 0

.wmi-row
  display: grid
  grid-template-columns: minmax(110px, 40%) minmax(0, 1fr)
  align-items: center
  column-gap: 12px
  min-height: 36px
  padding: 4px 0
  border-bottom: 1px solid #EEF0F3

.wmi-row__label
  color: #4B5563
  font-size: 0.8125rem
  overflow-wrap: anywhere

.wmi-row__value
  display: flex
  align-items: center
  gap: 8px
  margin: 0
  min-width: 0
  color: #1F2937
  font-size: 0.875rem
  overflow-wrap: anywhere

.wmi-num
  font-variant-numeric: tabular-nums

.wmi-code
  font-family: ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace
  font-size: 0.8125rem
  padding: 1px 6px
  border-radius: 4px
  background: #F1F3F6
  color: #1F2937
  overflow-wrap: anywhere

.wmi-row__text
  flex: 1 1 auto
  min-width: 0

.wmi-copy
  flex: 0 0 auto
  color: #4B5563
  opacity: 0
  transition: opacity 0.15s ease

.wmi-row:hover .wmi-copy,
.wmi-row:focus-within .wmi-copy
  opacity: 1

@media (hover: none)
  .wmi-copy
    opacity: 1

@media (prefers-reduced-motion: reduce)
  .wmi-copy
    transition: none

.wmi-empty
  color: #4B5563
</style>

<style lang="sass">
// 深色模式（scoped 內 :global 會被丟掉，所以獨立寫；class 皆有 wmi- 前綴）
body.body--dark .wmi-card
  background: #1D1D1D

body.body--dark .wmi-card__title
  color: #F3F4F6
  border-bottom-color: rgba(255, 255, 255, 0.12)

body.body--dark .wmi-row
  border-bottom-color: rgba(255, 255, 255, 0.08)

body.body--dark .wmi-row__label,
body.body--dark .wmi-empty,
body.body--dark .wmi-copy
  color: #AAB4C3

body.body--dark .wmi-row__value
  color: #E5E7EB

body.body--dark .wmi-code
  background: rgba(255, 255, 255, 0.08)
  color: #E5E7EB
</style>
