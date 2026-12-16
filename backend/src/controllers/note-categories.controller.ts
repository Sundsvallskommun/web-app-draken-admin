import { apiServiceName } from '@/config/api-config';
import { NoteCategory as supportmanagementNoteCategory, NamespaceConfig } from '@/data-contracts/supportmanagement/data-contracts';
import { NoteCategoryRequestDto, NoteCategoryUpdateDto } from '@/dtos/note-category.dto';
import { HttpException } from '@/exceptions/HttpException';
import ApiResponse from '@/interfaces/api-service.interface';
import { RequestWithUser } from '@/interfaces/auth.interface';
import { NoteCategory, NoteCategoryApiResponse, NoteCategoryDeleteApiResponse, NoteCategoriesApiResponse } from '@/responses/note-category.response';
import ApiService from '@/services/api.service';
import { logger } from '@/utils/logger';
import authMiddleware from '@middlewares/auth.middleware';
import { Response } from 'express';
import { Body, Controller, Delete, Get, Param, Patch, Post, QueryParam, Req, Res, UseBefore } from 'routing-controllers';
import { OpenAPI, ResponseSchema } from 'routing-controllers-openapi';

/**
 * Note categories are namespace metadata in Support Management
 * (`/{municipalityId}/{namespace}/metadata/notecategories`). They are the
 * categories a note on an errand can be filed under.
 */
export const mapNoteCategory = (category: supportmanagementNoteCategory, namespace: string): NoteCategory => ({
  id: category.id,
  name: category.name ?? '',
  displayName: category.displayName ?? undefined,
  sortOrder: category.sortOrder ?? undefined,
  deprecated: category.deprecated ?? false,
  namespace,
  createdAt: category.created,
  updatedAt: category.modified,
});

@Controller()
export class NoteCategoriesController {
  private apiService = new ApiService();
  SERVICE = apiServiceName('supportmanagement');

  private categoriesUrl(municipalityId: number, namespace: string, id?: string): string {
    const base = `${this.SERVICE}/${municipalityId}/${namespace}/metadata/notecategories`;
    return id ? `${base}/${id}` : base;
  }

  @Post('/note-categories/:municipalityId')
  @OpenAPI({ summary: 'Create new note category' })
  @UseBefore(authMiddleware)
  @ResponseSchema(NoteCategoryApiResponse)
  async createNoteCategory(
    @Req() req: RequestWithUser,
    @Body() body: NoteCategoryRequestDto,
    @Res() response: Response<NoteCategoryApiResponse>,
    @Param('municipalityId') municipalityId: number,
  ): Promise<Response<NoteCategoryApiResponse>> {
    try {
      const url = this.categoriesUrl(municipalityId, body.namespace);

      const categoryData: supportmanagementNoteCategory = {
        name: body.name,
        displayName: body.displayName,
        sortOrder: body.sortOrder,
        deprecated: body.deprecated ?? false,
      };

      const postRes = await this.apiService.post<supportmanagementNoteCategory>({ url, data: categoryData }, req.user);

      if (postRes.data?.id) {
        const res = await this.apiService.get<supportmanagementNoteCategory>(
          { url: this.categoriesUrl(municipalityId, body.namespace, postRes.data.id) },
          req.user,
        );
        return response.send({ data: mapNoteCategory(res.data, body.namespace), message: 'success' });
      }

      // The gateway answers 201 with a Location header and no body: list and find by name
      const listRes = await this.apiService.get<supportmanagementNoteCategory[]>({ url }, req.user);
      const created = listRes.data.find(category => category.name === body.name);
      if (!created) {
        throw new HttpException(500, 'Note category was created but could not be read back');
      }

      return response.send({ data: mapNoteCategory(created, body.namespace), message: 'success' });
    } catch (error) {
      logger.error('Error creating note category', error);
      throw new HttpException(error?.status ?? 500, error?.message ?? 'Internal Server Error');
    }
  }

  @Get('/note-categories/:municipalityId')
  @OpenAPI({ summary: 'Get all note categories' })
  @UseBefore(authMiddleware)
  @ResponseSchema(NoteCategoriesApiResponse)
  async getNoteCategories(
    @Req() req: RequestWithUser,
    @Res() response: Response<NoteCategoriesApiResponse>,
    @Param('municipalityId') municipalityId: number,
    @QueryParam('namespace') namespace?: string,
  ): Promise<Response<NoteCategoriesApiResponse>> {
    try {
      let namespacesToSearch: string[] = [];

      if (namespace) {
        namespacesToSearch = [namespace];
      } else {
        const namespacesUrl = `${this.SERVICE}/namespace-configs?municipalityId=${municipalityId}`;
        const namespacesRes = await this.apiService.get<NamespaceConfig[]>({ url: namespacesUrl }, req.user);
        namespacesToSearch = namespacesRes.data.map(n => n.namespace);
      }

      const categoryResponses = await Promise.all(
        namespacesToSearch.map(ns =>
          this.apiService
            .get<supportmanagementNoteCategory[]>({ url: this.categoriesUrl(municipalityId, ns) }, req.user)
            .then(res => ({ namespace: ns, categories: res.data })),
        ),
      );

      const data: NoteCategory[] = categoryResponses.flatMap(({ namespace: ns, categories }) =>
        categories.map(category => mapNoteCategory(category, ns)),
      );

      return response.send({ data, message: 'success' });
    } catch (error) {
      logger.error('Error getting note categories', error);
      throw new HttpException(error?.status ?? 500, error?.message ?? 'Internal Server Error');
    }
  }

  @Get('/note-categories/:municipalityId/:namespace/:id')
  @OpenAPI({ summary: 'Get a note category by UUID' })
  @UseBefore(authMiddleware)
  @ResponseSchema(NoteCategoryApiResponse)
  async getNoteCategory(
    @Req() req: RequestWithUser,
    @Res() response: Response<NoteCategoryApiResponse>,
    @Param('municipalityId') municipalityId: number,
    @Param('namespace') namespace: string,
    @Param('id') id: string,
  ): Promise<Response<NoteCategoryApiResponse>> {
    try {
      const res = await this.apiService.get<supportmanagementNoteCategory>({ url: this.categoriesUrl(municipalityId, namespace, id) }, req.user);
      return response.send({ data: mapNoteCategory(res.data, namespace), message: 'success' });
    } catch (error) {
      logger.error('Error getting note category', error);
      throw new HttpException(error?.status ?? 500, error?.message ?? 'Internal Server Error');
    }
  }

  @Patch('/note-categories/:municipalityId/:namespace/:id')
  @OpenAPI({ summary: 'Update a note category by UUID' })
  @UseBefore(authMiddleware)
  @ResponseSchema(NoteCategoryApiResponse)
  async updateNoteCategory(
    @Req() req: RequestWithUser,
    @Body() body: NoteCategoryUpdateDto,
    @Res() response: Response<NoteCategoryApiResponse>,
    @Param('municipalityId') municipalityId: number,
    @Param('namespace') namespace: string,
    @Param('id') id: string,
  ): Promise<Response<NoteCategoryApiResponse>> {
    try {
      const url = this.categoriesUrl(municipalityId, namespace, id);

      // Fetch current to preserve the immutable name key (required by the gateway)
      const current = await this.apiService.get<supportmanagementNoteCategory>({ url }, req.user);

      const patchData: supportmanagementNoteCategory = {
        name: current.data.name,
      };
      if (body.displayName !== undefined) {
        patchData.displayName = body.displayName;
      }
      if (body.sortOrder !== undefined) {
        patchData.sortOrder = body.sortOrder;
      }
      if (body.deprecated !== undefined) {
        patchData.deprecated = body.deprecated;
      }

      await this.apiService.patch<supportmanagementNoteCategory>({ url, data: patchData }, req.user);

      const res = await this.apiService.get<supportmanagementNoteCategory>({ url }, req.user);
      return response.send({ data: mapNoteCategory(res.data, namespace), message: 'success' });
    } catch (error) {
      logger.error('Error updating note category', error);
      throw new HttpException(error?.status ?? 500, error?.message ?? 'Internal Server Error');
    }
  }

  @Delete('/note-categories/:municipalityId/:namespace/:id')
  @OpenAPI({ summary: 'Delete a note category by UUID' })
  @UseBefore(authMiddleware)
  @ResponseSchema(NoteCategoryDeleteApiResponse)
  async deleteNoteCategory(
    @Req() req: RequestWithUser,
    @Res() response: Response<ApiResponse<boolean>>,
    @Param('municipalityId') municipalityId: number,
    @Param('namespace') namespace: string,
    @Param('id') id: string,
  ): Promise<Response<ApiResponse<boolean>>> {
    try {
      await this.apiService.delete<{}>({ url: this.categoriesUrl(municipalityId, namespace, id) }, req.user);
      return response.send({ data: true, message: 'Note category deleted successfully' });
    } catch (error) {
      logger.error('Error deleting note category', error);
      throw new HttpException(error?.status ?? 500, error?.message ?? 'Internal Server Error');
    }
  }
}
