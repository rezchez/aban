import { activitiesNotesApi } from "./crm/activities-notes";
import { chatApi } from "./crm/chat";
import { dashboardReportsApi } from "./crm/dashboard-reports";
import { leadsDealsApi } from "./crm/leads-deals";
import { metadataApi } from "./crm/metadata";
import { processesApi } from "./crm/processes";

export * from "./crm/types";

export const crmApi = {
  ...dashboardReportsApi,
  ...processesApi,
  ...leadsDealsApi,
  ...activitiesNotesApi,
  ...metadataApi,
  ...chatApi,
};
