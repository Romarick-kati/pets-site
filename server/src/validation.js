import { z } from 'zod';
export const registerSchema=z.object({email:z.string().email().max(320),password:z.string().min(10).max(128),firstName:z.string().trim().min(1).max(80),lastName:z.string().trim().min(1).max(80)});
export const loginSchema=z.object({email:z.string().email(),password:z.string().min(1).max(128)});
export const enquirySchema=z.object({listingId:z.string().uuid().optional().nullable(),name:z.string().trim().min(2).max(120),email:z.string().email().max(320),phone:z.string().max(40).optional(),message:z.string().trim().min(10).max(4000),consent:z.literal(true),attribution:z.record(z.string(),z.any()).optional()});
const listingBase=z.object({title:z.string().trim().min(3).max(140),slug:z.string().trim().min(3).max(160).regex(/^[a-z0-9-]+$/),description:z.string().min(10),categoryId:z.string().uuid(),breedOrTypeId:z.string().uuid().optional().nullable(),status:z.enum(['DRAFT','PENDING','PUBLISHED','ARCHIVED','REJECTED']),price:z.number().nonnegative().optional().nullable(),currency:z.string().length(3),locationPublic:z.string().max(120).optional().nullable(),country:z.string().length(2).toUpperCase().optional(),attributes:z.record(z.string(),z.any()).optional()});
// Creating a listing fills in sensible defaults; updating one (PATCH) only changes what is sent.
export const listingSchema=listingBase.extend({status:listingBase.shape.status.default('DRAFT'),currency:listingBase.shape.currency.default('GBP')});
export const listingPatchSchema=listingBase.partial();
export const validate=(schema)=>(req,res,next)=>{const parsed=schema.safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'Please check the submitted information.',details:z.flattenError(parsed.error)});req.validated=parsed.data;next();};
