import { Api } from '@data-contracts/backend/Api';
import {
  AttachmentPurpose,
  AttachmentPurposeRequestDto,
  AttachmentPurposeUpdateDto,
  Category,
  CategoryRequestDto,
  CategoryUpdateDto,
  ContactReason,
  ContactReasonRequestDto,
  ContactReasonUpdateDto,
  DecisionOutcome,
  DecisionOutcomeRequestDto,
  DecisionOutcomeUpdateDto,
  EmailIntegrationData,
  EmailIntegrationDto,
  FeatureFlag,
  FeatureFlagRequestDto,
  MeasureType,
  MeasureTypeRequestDto,
  MeasureTypeUpdateDto,
  NoteCategory,
  NoteCategoryRequestDto,
  NoteCategoryUpdateDto,
  Namespace,
  NamespaceRequestDto,
  Role,
  RoleRequestDto,
  RoleUpdateDto,
  StatementOutcome,
  StatementOutcomeRequestDto,
  StatementOutcomeUpdateDto,
  Status,
  StatusRequestDto,
  StatusUpdateDto,
  UpdateFeatureFlagDto,
} from '@data-contracts/backend/data-contracts';
import { LabelNode } from '@interfaces/label';
import { Resource } from '@interfaces/resource';
import { ID } from '@interfaces/resource-services';
import { ServiceResponse } from '@interfaces/services';
import { JsonSchema, JsonSchemaCreateRequest } from '@interfaces/jsonschema';
import { Template } from '@services/templating/templating-service';
import { HttpClient } from './http-client';

const httpClient = new HttpClient({ baseURL: process.env.NEXT_PUBLIC_API_URL, withCredentials: true });
const apiService = new Api({ baseURL: process.env.NEXT_PUBLIC_API_URL, withCredentials: true });

const featureFlags: Resource<FeatureFlag, FeatureFlagRequestDto, UpdateFeatureFlagDto> = {
  name: 'featureFlags',
  getOne: apiService.featureFlagControllerGetFeatureFlag,
  getMany: apiService.featureFlagControllerGetFeatureFlags,
  create: apiService.featureFlagControllerCreateFeatureFlag,
  update: apiService.featureFlagControllerUpdateFeatureFlag,
  remove: apiService.featureFlagControllerDeleteFeatureFlag,

  defaultValues: {
    name: '',
    description: '',
    enabled: false,
    application: '',
    namespace: '',
  },
  requiredFields: ['name', 'description', 'enabled', 'application', 'namespace'],
};

const namespaces: Resource<Namespace, NamespaceRequestDto, NamespaceRequestDto> = {
  name: 'namespaces',
  getOne: apiService.namespaceControllerGetNamespace,
  getMany: apiService.namespaceControllerGetSupportManagementNamespaces,
  create: apiService.namespaceControllerCreateNamespace,
  update: apiService.namespaceControllerUpdateNamespace,

  defaultValues: {
    namespace: '',
    displayName: '',
    shortCode: '',
    notificationTTLInDays: 40,
    accessControl: false,
    notifyReporter: false,
  },
  requiredFields: ['namespace', 'displayName', 'shortCode', 'notificationTTLInDays'],
};

const roles: Resource<Role, RoleRequestDto, RoleUpdateDto> = {
  name: 'roles',
  getMany: apiService.rolesControllerGetRoles,
  getOne: (municipalityId, id) => {
    const [namespace, role] = (id as string).split('/');
    return apiService.rolesControllerGetRole(municipalityId, namespace, role);
  },
  create: apiService.rolesControllerCreateRole,
  update: (municipalityId, id, data) => {
    const [namespace, role] = (id as string).split('/');
    return apiService.rolesControllerUpdateRole(municipalityId, namespace, role, data);
  },
  remove: (_municipalityId, _namespace, compositeId) => {
    const [ns, name] = (compositeId as string).split('/');
    return apiService.rolesControllerDeleteRole(_municipalityId, ns, name);
  },

  defaultValues: {
    name: '',
    displayName: '',
    namespace: '',
  },
  requiredFields: ['name', 'displayName', 'namespace'],
};

const statuses: Resource<Status, StatusRequestDto, StatusUpdateDto> = {
  name: 'statuses',
  getMany: apiService.statusesControllerGetStatuses,
  getOne: (municipalityId, id) => {
    const [namespace, status] = (id as string).split('/');
    return apiService.statusesControllerGetStatus(municipalityId, namespace, status);
  },
  create: apiService.statusesControllerCreateStatus,
  update: (municipalityId, id, data) => {
    const [namespace, status] = (id as string).split('/');
    return apiService.statusesControllerUpdateStatus(municipalityId, namespace, status, data);
  },
  remove: (_municipalityId, _namespace, compositeId) => {
    const [ns, name] = (compositeId as string).split('/');
    return apiService.statusesControllerDeleteStatus(_municipalityId, ns, name);
  },

  defaultValues: {
    name: '',
    displayName: '',
    externalDisplayName: '',
    sortOrder: undefined,
    namespace: '',
  },
  requiredFields: ['name', 'namespace'],
};

// TODO: Refactor templates to use apiService?
const templates: Resource<Template> = {
  name: 'templates',

  getMany: async (
    municipalityId: number,
    query?: {
      namespace?: string;
    }
  ) => {
    return httpClient.request<ServiceResponse<Template[]>, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/templates/${municipalityId}?namespace=${query?.namespace}`,
      method: 'GET',
    });
  },

  getOne: async (municipalityId: number, identifier: ID) => {
    const res = await httpClient.request<ServiceResponse<Template>, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/templates/${municipalityId}/${identifier}`,
      method: 'GET',
    });
    return res;
  },

  update: async (municipalityId: number, identifier: ID, data: Partial<Template>) => {
    const response = await httpClient.request<Template, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/templates/${municipalityId}`,
      method: 'POST',
      body: data,
    });

    return {
      ...response,
      data: { data: response.data },
    };
  },

  create: async (municipalityId: number, data: Partial<Template>) => {
    const response = await httpClient.request<Template, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/templates/${municipalityId}`,
      method: 'POST',
      body: data,
    });

    return {
      ...response,
      data: { data: response.data },
    };
  },

  defaultValues: {
    identifier: '',
    name: '',
    description: '',
    metadata: '[]',
    defaultValues: '[]',
    content: '',
    versionIncrement: 'MINOR',
    changeLog: '',
    id: undefined,
  },
  requiredFields: ['identifier'],
};

// Helper to calculate next version
const getNextSchemaVersion = (currentVersion: string, increment: 'MINOR' | 'MAJOR'): string => {
  const [major, minor] = currentVersion.split('.').map(Number);
  if (increment === 'MAJOR') {
    return `${major + 1}.0`;
  }
  return `${major}.${minor + 1}`;
};

const jsonSchemas: Resource<JsonSchema, Partial<JsonSchemaCreateRequest>, Partial<JsonSchemaCreateRequest>> = {
  name: 'jsonSchemas',

  getMany: async (municipalityId: number) => {
    return httpClient.request<ServiceResponse<JsonSchema[]>, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/jsonschemas/${municipalityId}`,
      method: 'GET',
    });
  },

  getOne: async (municipalityId: number, id: ID) => {
    return httpClient.request<ServiceResponse<JsonSchema>, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/jsonschemas/${municipalityId}/${id}`,
      method: 'GET',
    });
  },

  create: async (municipalityId: number, data: Partial<JsonSchema>) => {
    const response = await httpClient.request<ServiceResponse<JsonSchema>, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/jsonschemas/${municipalityId}`,
      method: 'POST',
      body: data,
    });
    return response;
  },

  // Update creates a new version of the schema (API doesn't support PUT)
  update: async (municipalityId: number, _id: ID, data: Partial<JsonSchema> & { versionIncrement?: 'MINOR' | 'MAJOR' }) => {
    const versionIncrement = data.versionIncrement || 'MINOR';
    const currentVersion = data.version || '1.0';
    const newVersion = getNextSchemaVersion(currentVersion, versionIncrement);

    // Create new schema with incremented version
    const createData = {
      name: data.name,
      version: newVersion,
      value: data.value,
      description: data.description,
    };

    const response = await httpClient.request<ServiceResponse<JsonSchema>, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/jsonschemas/${municipalityId}`,
      method: 'POST',
      body: createData,
    });

    return {
      ...response,
      data: { data: response.data?.data },
    };
  },

  remove: async (municipalityId: number, _filter: unknown, id: ID) => {
    return httpClient.request<ServiceResponse<boolean>, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/jsonschemas/${municipalityId}/${id}`,
      method: 'DELETE',
    });
  },

  defaultValues: {
    name: '',
    version: '1.0',
    value: {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      type: 'object',
      properties: {},
    },
    description: '',
  },
  requiredFields: ['name', 'version', 'value'],
};

const labels: Resource<LabelNode> = {
  name: 'labels',

  getMany: async (
    municipalityId: number,
    query?: {
      namespace?: string;
    }
  ) => {
    if (!query?.namespace) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return { data: { data: [], message: 'no namespace' } } as any;
    }
    return httpClient.request<ServiceResponse<LabelNode[]>, unknown>({
      path: `${process.env.NEXT_PUBLIC_API_PATH}/labels/${municipalityId}/${query.namespace}`,
      method: 'GET',
    });
  },

  defaultValues: {
    classification: '',
    displayName: '',
    resourceName: '',
  },
  requiredFields: ['classification', 'resourceName'],
};

const emailIntegration: Resource<EmailIntegrationData, EmailIntegrationDto, EmailIntegrationDto> = {
  name: 'emailIntegration',
  getMany: async (municipalityId: number, query?: { namespace?: string }) => {
    if (query?.namespace) {
      const res = await apiService.emailIntegrationControllerGetEmailIntegration(municipalityId, query.namespace);
      const data = res.data?.data ? [{ ...res.data.data, namespace: query.namespace }] : [];
      return { ...res, data: { data, message: res.data?.message } };
    }

    const namespaceRes = await apiService.namespaceControllerGetSupportManagementNamespaces(municipalityId);
    const namespaceRows = namespaceRes.data?.data ?? [];
    const integrations = await Promise.allSettled(
      namespaceRows.map(async ({ namespace }) => {
        const res = await apiService.emailIntegrationControllerGetEmailIntegration(municipalityId, namespace);
        return res.data?.data ? { ...res.data.data, namespace } : undefined;
      })
    );
    const data = integrations.flatMap((result) => (result.status === 'fulfilled' && result.value ? [result.value] : []));

    return { ...namespaceRes, data: { data, message: namespaceRes.data?.message } };
  },
  getOne: (municipalityId, id) => {
    return apiService.emailIntegrationControllerGetEmailIntegration(municipalityId, id as string);
  },
  update: (municipalityId, id, data) => {
    return apiService.emailIntegrationControllerUpdateEmailIntegration(municipalityId, id as string, data);
  },
  defaultValues: {
    enabled: false,
    errandClosedEmailSender: '',
    errandClosedEmailTemplate: '',
    errandClosedEmailHTMLTemplate: '',
    errandNewEmailSender: '',
    errandNewEmailTemplate: '',
    errandNewEmailHTMLTemplate: '',
    daysOfInactivityBeforeReject: undefined,
    statusForNew: '',
    triggerStatusChangeOn: '',
    statusChangeTo: '',
    inactiveStatus: '',
    addSenderAsStakeholder: false,
    stakeholderRole: '',
    errandChannel: '',
    ignoreAutoReply: true,
    ignoreNoReply: true,
  },
  requiredFields: ['enabled', 'statusForNew', 'ignoreAutoReply', 'ignoreNoReply'],
};

const contactReasons: Resource<ContactReason, ContactReasonRequestDto, ContactReasonUpdateDto> = {
  name: 'contactReasons',
  getMany: apiService.contactReasonsControllerGetContactReasons,
  getOne: (municipalityId, id) => {
    const [namespace, contactReasonId] = (id as string).split('/');
    return apiService.contactReasonsControllerGetContactReason(municipalityId, namespace, contactReasonId);
  },
  create: apiService.contactReasonsControllerCreateContactReason,
  update: (municipalityId, id, data) => {
    const [namespace, contactReasonId] = (id as string).split('/');
    return apiService.contactReasonsControllerUpdateContactReason(municipalityId, namespace, contactReasonId, data);
  },
  remove: (_municipalityId, _namespace, compositeId) => {
    const [ns, contactReasonId] = (compositeId as string).split('/');
    return apiService.contactReasonsControllerDeleteContactReason(_municipalityId, ns, contactReasonId);
  },

  defaultValues: {
    reason: '',
    displayName: '',
    namespace: '',
  },
  requiredFields: ['reason', 'namespace'],
};

const categories: Resource<Category, CategoryRequestDto, CategoryUpdateDto> = {
  name: 'categories',
  getMany: apiService.categoriesControllerGetCategories,
  getOne: (municipalityId, id) => {
    const [namespace, categoryName] = (id as string).split('/');
    return apiService.categoriesControllerGetCategory(municipalityId, namespace, categoryName);
  },
  create: apiService.categoriesControllerCreateCategory,
  update: (municipalityId, id, data) => {
    const [namespace, categoryName] = (id as string).split('/');
    return apiService.categoriesControllerUpdateCategory(municipalityId, namespace, categoryName, data);
  },
  remove: (_municipalityId, _namespace, compositeId) => {
    const [ns, categoryName] = (compositeId as string).split('/');
    return apiService.categoriesControllerDeleteCategory(_municipalityId, ns, categoryName);
  },

  defaultValues: {
    name: '',
    displayName: '',
    sortOrder: undefined,
    types: [],
    namespace: '',
  },
  requiredFields: ['name', 'namespace'],
};

const attachmentPurposes: Resource<AttachmentPurpose, AttachmentPurposeRequestDto, AttachmentPurposeUpdateDto> = {
  name: 'attachmentPurposes',
  getMany: apiService.attachmentPurposesControllerGetAttachmentPurposes,
  getOne: (municipalityId, id) => {
    const [namespace, purposeId] = (id as string).split('/');
    return apiService.attachmentPurposesControllerGetAttachmentPurpose(municipalityId, namespace, purposeId);
  },
  create: apiService.attachmentPurposesControllerCreateAttachmentPurpose,
  update: (municipalityId, id, data) => {
    const [namespace, purposeId] = (id as string).split('/');
    return apiService.attachmentPurposesControllerUpdateAttachmentPurpose(municipalityId, namespace, purposeId, data);
  },
  remove: (_municipalityId, _namespace, compositeId) => {
    const [ns, purposeId] = (compositeId as string).split('/');
    return apiService.attachmentPurposesControllerDeleteAttachmentPurpose(_municipalityId, ns, purposeId);
  },

  defaultValues: {
    name: '',
    displayName: '',
    sortOrder: undefined,
    deprecated: false,
    namespace: '',
  },
  requiredFields: ['name', 'namespace'],
};

const measureTypes: Resource<MeasureType, MeasureTypeRequestDto, MeasureTypeUpdateDto> = {
  name: 'measureTypes',
  getMany: apiService.measureTypesControllerGetMeasureTypes,
  getOne: (municipalityId, id) => {
    const [namespace, measureTypeId] = (id as string).split('/');
    return apiService.measureTypesControllerGetMeasureType(municipalityId, namespace, measureTypeId);
  },
  create: apiService.measureTypesControllerCreateMeasureType,
  update: (municipalityId, id, data) => {
    const [namespace, measureTypeId] = (id as string).split('/');
    return apiService.measureTypesControllerUpdateMeasureType(municipalityId, namespace, measureTypeId, data);
  },
  remove: (_municipalityId, _namespace, compositeId) => {
    const [ns, measureTypeId] = (compositeId as string).split('/');
    return apiService.measureTypesControllerDeleteMeasureType(_municipalityId, ns, measureTypeId);
  },

  defaultValues: {
    name: '',
    displayName: '',
    measureGroups: [],
    sortOrder: undefined,
    deprecated: false,
    namespace: '',
  },
  requiredFields: ['name', 'measureGroups', 'namespace'],
};

const decisionOutcomes: Resource<DecisionOutcome, DecisionOutcomeRequestDto, DecisionOutcomeUpdateDto> = {
  name: 'decisionOutcomes',
  getMany: apiService.decisionOutcomesControllerGetDecisionOutcomes,
  getOne: (municipalityId, id) => {
    const [namespace, outcomeId] = (id as string).split('/');
    return apiService.decisionOutcomesControllerGetDecisionOutcome(municipalityId, namespace, outcomeId);
  },
  create: apiService.decisionOutcomesControllerCreateDecisionOutcome,
  update: (municipalityId, id, data) => {
    const [namespace, outcomeId] = (id as string).split('/');
    return apiService.decisionOutcomesControllerUpdateDecisionOutcome(municipalityId, namespace, outcomeId, data);
  },
  remove: (_municipalityId, _namespace, compositeId) => {
    const [ns, outcomeId] = (compositeId as string).split('/');
    return apiService.decisionOutcomesControllerDeleteDecisionOutcome(_municipalityId, ns, outcomeId);
  },

  defaultValues: {
    name: '',
    displayName: '',
    sortOrder: undefined,
    deprecated: false,
    namespace: '',
  },
  requiredFields: ['name', 'namespace'],
};

const statementOutcomes: Resource<StatementOutcome, StatementOutcomeRequestDto, StatementOutcomeUpdateDto> = {
  name: 'statementOutcomes',
  getMany: apiService.statementOutcomesControllerGetStatementOutcomes,
  getOne: (municipalityId, id) => {
    const [namespace, outcomeId] = (id as string).split('/');
    return apiService.statementOutcomesControllerGetStatementOutcome(municipalityId, namespace, outcomeId);
  },
  create: apiService.statementOutcomesControllerCreateStatementOutcome,
  update: (municipalityId, id, data) => {
    const [namespace, outcomeId] = (id as string).split('/');
    return apiService.statementOutcomesControllerUpdateStatementOutcome(municipalityId, namespace, outcomeId, data);
  },
  remove: (_municipalityId, _namespace, compositeId) => {
    const [ns, outcomeId] = (compositeId as string).split('/');
    return apiService.statementOutcomesControllerDeleteStatementOutcome(_municipalityId, ns, outcomeId);
  },

  defaultValues: {
    name: '',
    displayName: '',
    sortOrder: undefined,
    responded: true,
    deprecated: false,
    namespace: '',
  },
  requiredFields: ['name', 'namespace'],
};

const noteCategories: Resource<NoteCategory, NoteCategoryRequestDto, NoteCategoryUpdateDto> = {
  name: 'noteCategories',
  getMany: apiService.noteCategoriesControllerGetNoteCategories,
  getOne: (municipalityId, id) => {
    const [namespace, categoryId] = (id as string).split('/');
    return apiService.noteCategoriesControllerGetNoteCategory(municipalityId, namespace, categoryId);
  },
  create: apiService.noteCategoriesControllerCreateNoteCategory,
  update: (municipalityId, id, data) => {
    const [namespace, categoryId] = (id as string).split('/');
    return apiService.noteCategoriesControllerUpdateNoteCategory(municipalityId, namespace, categoryId, data);
  },
  remove: (_municipalityId, _namespace, compositeId) => {
    const [ns, categoryId] = (compositeId as string).split('/');
    return apiService.noteCategoriesControllerDeleteNoteCategory(_municipalityId, ns, categoryId);
  },

  defaultValues: {
    name: '',
    displayName: '',
    sortOrder: undefined,
    deprecated: false,
    namespace: '',
  },
  requiredFields: ['name', 'namespace'],
};

const resources = {
  featureFlags,
  labels,
  roles,
  statuses,
  contactReasons,
  categories,
  attachmentPurposes,
  measureTypes,
  decisionOutcomes,
  statementOutcomes,
  noteCategories,
  emailIntegration,
  namespaces,
  templates,
  jsonSchemas,
};
export default resources;
