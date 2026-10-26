import type { Request, Response } from "express";
import * as eventService from "../services/events.js";
import type { EventCreateInput, EventDiscoveryQuery, EventPatchInput, OwnedEventQuery } from "../schemas/events.js";

export async function create(req: Request, res: Response): Promise<void> {
  res.status(201).json({ event: await eventService.createEvent(req.auth!.userId, req.body as EventCreateInput) });
}

export async function discover(req: Request, res: Response): Promise<void> {
  res.json(await eventService.discoverEvents(res.locals.validatedQuery as EventDiscoveryQuery));
}

export async function getPublic(req: Request, res: Response): Promise<void> {
  res.json(await eventService.getPublicEvent(req.params.id as string));
}

export async function mine(req: Request, res: Response): Promise<void> {
  const query = res.locals.validatedQuery as OwnedEventQuery;
  res.json(await eventService.listOwnedEvents(req.auth!.userId, query.page, query.page_size));
}

export async function manage(req: Request, res: Response): Promise<void> {
  res.json(await eventService.getManageEvent(req.auth!.userId, req.params.id as string));
}

export async function patch(req: Request, res: Response): Promise<void> {
  res.json(await eventService.updateOwnedEvent(req.auth!.userId, req.params.id as string, req.body as EventPatchInput));
}

export async function publish(req: Request, res: Response): Promise<void> {
  res.json(await eventService.publishOwnedEvent(req.auth!.userId, req.params.id as string));
}

export async function unpublish(req: Request, res: Response): Promise<void> {
  res.json(await eventService.unpublishOwnedEvent(req.auth!.userId, req.params.id as string));
}

export async function cancel(req: Request, res: Response): Promise<void> {
  res.json(await eventService.cancelOwnedEvent(req.auth!.userId, req.params.id as string));
}

export async function remove(req: Request, res: Response): Promise<void> {
  await eventService.deleteOwnedDraft(req.auth!.userId, req.params.id as string);
  res.status(204).send();
}
