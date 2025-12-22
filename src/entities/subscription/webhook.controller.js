import Stripe from "stripe";
import Plan from "../plan/plan.model.js";
import User from "../auth/auth.model.js";


const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);


export const stripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;

    const userId = session.metadata.userId;
    const planId = session.metadata.planId;
    const billingCycle = session.metadata.billingCycle;

    const plan = await Plan.findById(planId);
    if (!plan) return res.status(400).send("Plan not found");

    const user = await User.findById(userId);
    if (!user) return res.status(400).send("User not found");

    // Calculate subscription dates
    const startDate = new Date();
    let endDate = new Date(startDate);

    if (billingCycle === "monthly") endDate.setMonth(endDate.getMonth() + 1);
    if (billingCycle === "yearly") endDate.setFullYear(endDate.getFullYear() + 1);
    if (billingCycle === "basic") endDate = null; 

    // Update subscription
    user.subscription = {
      planId,
      startDate,
      endDate,
    };

    user.hasActiveSubscription = true;
    user.subscriptionExpireDate = endDate;

    await user.save();
  }

  res.status(200).send("Webhook received");
};
