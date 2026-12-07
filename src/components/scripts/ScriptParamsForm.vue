<template>
  <q-card flat bordered class="script-params">
    <q-card-section>
      <div class="text-subtitle1">{{ $t("agentModals.paramsForm.title") }}</div>
      <div class="text-caption">{{ $t("agentModals.paramsForm.help") }}</div>
      <div
        v-for="(note, i) in parsed.notes"
        :key="i"
        class="text-body2 q-mt-xs script-params__note"
      >
        {{ note }}
      </div>
    </q-card-section>

    <q-card-section
      v-for="group in groups"
      :key="group.target"
      class="q-pt-none"
    >
      <fieldset class="script-params__group">
        <legend class="text-weight-medium">{{ group.title }}</legend>
        <div class="row q-col-gutter-md">
          <div
            v-for="field in group.fields"
            :key="fieldKey(field)"
            class="col-12 col-md-6"
          >
            <q-checkbox
              v-if="field.kind === 'switch'"
              :model-value="values[fieldKey(field)] === true"
              @update:model-value="(v) => (values[fieldKey(field)] = v)"
              :label="field.name"
              :aria-describedby="descriptionId(field)"
              class="script-params__switch"
            />
            <q-select
              v-else-if="field.kind === 'select'"
              v-model="values[fieldKey(field)]"
              :options="field.options"
              :label="label(field)"
              :rules="rules(field)"
              :aria-describedby="descriptionId(field)"
              reactive-rules
              clearable
              outlined
              dense
              options-dense
              hide-bottom-space
            />
            <q-input
              v-else
              :model-value="(values[fieldKey(field)] as string) ?? ''"
              @update:model-value="
                (v) => (values[fieldKey(field)] = v as string)
              "
              :type="
                field.target === 'env' && !shown[fieldKey(field)]
                  ? 'password'
                  : 'text'
              "
              :label="label(field)"
              :placeholder="placeholder(field)"
              :rules="rules(field)"
              :aria-describedby="descriptionId(field)"
              :autocomplete="field.target === 'env' ? 'new-password' : 'off'"
              spellcheck="false"
              autocapitalize="off"
              reactive-rules
              stack-label
              outlined
              dense
              hide-bottom-space
              @keydown.enter.prevent
            >
              <template v-if="field.target === 'env'" v-slot:append>
                <q-btn
                  flat
                  round
                  dense
                  type="button"
                  :icon="
                    shown[fieldKey(field)] ? 'visibility_off' : 'visibility'
                  "
                  :aria-label="
                    $t(
                      shown[fieldKey(field)]
                        ? 'agentModals.paramsForm.hideValue'
                        : 'agentModals.paramsForm.showValue',
                      { name: field.name },
                    )
                  "
                  :aria-pressed="!!shown[fieldKey(field)]"
                  @click="shown[fieldKey(field)] = !shown[fieldKey(field)]"
                />
              </template>
            </q-input>
            <div
              :id="descriptionId(field)"
              class="text-caption script-params__note"
            >
              {{ field.description }}
            </div>
          </div>
        </div>
      </fieldset>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive } from "vue";
import { useI18n } from "vue-i18n";
import {
  fieldKey,
  isFilled,
  isMissingRequirement,
  mergeParams,
} from "@/utils/scriptSyntax";
import type {
  ParamField,
  ParamValues,
  ParsedSyntax,
} from "@/utils/scriptSyntax";

const props = defineProps<{
  parsed: ParsedSyntax;
  args?: string[] | null; // manual / script default arguments
  envVars?: string[] | null;
}>();

const { t } = useI18n();

// Values live only in this component: the parent keys it by script id, so
// they are dropped when the script changes or the dialog closes. They may be
// secrets, so never persist or log them.
const values = reactive<ParamValues>({});
const shown = reactive<Record<string, boolean>>({});

onBeforeUnmount(() => {
  for (const key of Object.keys(values)) delete values[key];
});

const groups = computed(() =>
  (["env", "args"] as const)
    .map((target) => ({
      target,
      title: t(
        target === "env"
          ? "agentModals.paramsForm.envSection"
          : "agentModals.paramsForm.argsSection",
      ),
      fields: props.parsed.fields.filter((f) => f.target === target),
    }))
    .filter((g) => g.fields.length),
);

function descriptionId(field: ParamField) {
  return `script-param-${field.target}-${field.name.replace(/^-/, "")}`;
}

function missing(field: ParamField) {
  return isMissingRequirement(
    field,
    props.parsed.fields,
    values,
    props.args ?? [],
    props.envVars ?? [],
  );
}

// "<hint>" is shown as is; a sample value is marked as an example so it does
// not read as already filled in
function placeholder(field: ParamField) {
  const hint = /^<(.*)>$/.exec(field.placeholder);
  if (hint) return hint[1];
  return field.placeholder
    ? t("agentModals.paramsForm.example", { value: field.placeholder })
    : "";
}

function label(field: ParamField) {
  return field.required
    ? `${field.name}（${t("agentModals.paramsForm.required")}）`
    : field.name;
}

function rules(field: ParamField) {
  if (!field.required) return [];
  return [
    () =>
      isFilled(field, values) ||
      !missing(field) ||
      t("agentModals.paramsForm.requiredError", { name: field.name }),
  ];
}

// returns the argument / env var lists to send, without touching the manual ones
function apply(args?: string[] | null, envVars?: string[] | null) {
  return mergeParams(props.parsed.fields, values, args ?? [], envVars ?? []);
}

defineExpose({ apply });
</script>

<style scoped>
.script-params__group {
  border: 0;
  margin: 0;
  padding: 0;
  min-width: 0;
}

.script-params__group legend {
  padding: 0;
  margin-bottom: 8px;
}

.script-params__note {
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.script-params__switch {
  min-height: 44px;
}

@media (max-width: 599px) {
  .script-params :deep(input) {
    font-size: 16px;
  }
}
</style>
