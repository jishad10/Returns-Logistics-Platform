import Joi from "joi";

export const createPlanSchema = Joi.object({
  name: Joi.string().trim().min(2).required(),
  price: Joi.number().min(0).required(),
  billingCycle: Joi.string().valid("basic", "monthly", "yearly").required(),

  title: Joi.string().allow(""),
  features: Joi.array().items(Joi.string().trim()).default([]),

  status: Joi.string().valid("active", "inactive").default("active"),

  emailNotifications: Joi.boolean().default(false),
  searchLimit: Joi.number().integer().default(0), 
  favoritesEnabled: Joi.boolean().default(false)
});

export const updatePlanSchema = Joi.object({
  name: Joi.string().trim().min(2),
  price: Joi.number().min(0),
  billingCycle: Joi.string().valid("basic", "monthly", "yearly"),
  
  title: Joi.string().allow(""),
  features: Joi.array().items(Joi.string().trim()),
  status: Joi.string().valid("active", "inactive"),

  emailNotifications: Joi.boolean(),
  searchLimit: Joi.number().integer(),  
  favoritesEnabled: Joi.boolean()
});

