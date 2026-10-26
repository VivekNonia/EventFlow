import type { Request, Response } from "express";
import * as registrationService from "../services/registrations.js";
import type { RegistrationListQuery } from "../schemas/events.js";

export async function create(req: Request, res: Response): Promise<void> {
  const result = await registrationService.createOrReactivateRegistration(req.params.id as string, req.auth!.userId);
  res.status(result.reactivated ? 200 : 201).json(result);
}

export async function mine(req: Request, res: Response): Promise<void> {
  res.json(await registrationService.getMyRegistration(req.params.id as string, req.auth!.userId));
}

export async function cancelMine(req: Request, res: Response): Promise<void> {
  res.json(await registrationService.cancelMyRegistration(req.params.id as string, req.auth!.userId));
}

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await registrationService.listEventRegistrations(req.params.id as string, req.auth!.userId, res.locals.validatedQuery as RegistrationListQuery));
}

export async function cancelOwned(req: Request, res: Response): Promise<void> {
  res.json(await registrationService.cancelOrganizerRegistration(
    req.params.id as string,
    req.params.registrationId as string,
    req.auth!.userId,
  ));
}
