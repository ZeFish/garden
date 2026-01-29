/**
 * Stripe Webhook Handler (Cloudflare Pages Function)
 * Handles Stripe subscription lifecycle events
 * 
 * Endpoint: /api/webhooks/stripe
 * 
 * Events handled:
 * - checkout.session.completed: Customer completed payment
 * - customer.subscription.created: Subscription created
 * - customer.subscription.updated: Subscription status changed
 * - customer.subscription.deleted: Subscription cancelled
 */

import Stripe from "stripe";
import { getUserByStripeCustomerId, updateSubscription } from "../../../src/lib/core/users/data.js";
import logger from "../../../src/lib/logger.js";

const log = Log({ scope: "stripe-webhook" });

/**
 * Handle POST requests from Stripe webhooks
 */
export async function onRequestPost(context) {
  const { request, env } = context;

  // Check if Stripe is configured
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
    return new Response(
      JSON.stringify({ error: "Stripe not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const stripe = new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: "2024-12-18.acacia",
  });

  // Get the signature from headers
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return new Response(
      JSON.stringify({ error: "Missing signature" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  let event;
  try {
    // Get the raw body
    const body = await request.text();
    
    // Verify webhook signature
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    log.error("Webhook signature verification failed:", err.message);
    return new Response(
      JSON.stringify({ error: `Webhook Error: ${err.message}` }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const db = env.DB;
  if (!db) {
    return new Response(
      JSON.stringify({ error: "Database not available" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  // Handle the event
  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        log.info("Checkout session completed:", session.id);
        
        // Get customer ID and subscription ID
        const customerId = session.customer;
        const subscriptionId = session.subscription;
        
        if (customerId && subscriptionId) {
          // Find user by customer ID
          const user = await getUserByStripeCustomerId(db, customerId);
          
          if (user) {
            // Retrieve subscription details
            const subscription = await stripe.subscriptions.retrieve(subscriptionId);
            
            // Update user subscription
            await updateSubscription(db, user.id, {
              subscriptionId: subscription.id,
              status: subscription.status,
              startDate: new Date(subscription.current_period_start * 1000).toISOString(),
              endDate: new Date(subscription.current_period_end * 1000).toISOString(),
              tier: "paid",
            });
            
            log.info(`User ${user.id} upgraded to paid tier`);
          }
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const subscription = event.data.object;
        log.info("Subscription event:", event.type, subscription.id);
        
        // Find user by customer ID
        const user = await getUserByStripeCustomerId(db, subscription.customer);
        
        if (user) {
          // Map Stripe status to our tier
          const tier = subscription.status === "active" ? "paid" : "free";
          
          await updateSubscription(db, user.id, {
            subscriptionId: subscription.id,
            status: subscription.status,
            startDate: new Date(subscription.current_period_start * 1000).toISOString(),
            endDate: new Date(subscription.current_period_end * 1000).toISOString(),
            tier,
          });
          
          log.info(`User ${user.id} subscription updated: ${subscription.status}`);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        log.info("Subscription cancelled:", subscription.id);
        
        // Find user by customer ID
        const user = await getUserByStripeCustomerId(db, subscription.customer);
        
        if (user) {
          // Downgrade to free tier but keep subscription history
          // We preserve the subscription_id and start_date for audit trail
          await updateSubscription(db, user.id, {
            subscriptionId: subscription.id, // Keep for history
            status: "canceled",
            startDate: user.subscription_start_date || new Date(subscription.start_date * 1000).toISOString(), // Preserve original start date
            endDate: new Date(subscription.current_period_end * 1000).toISOString(),
            tier: "free",
          });
          
          log.info(`User ${user.id} downgraded to free tier`);
        }
        break;
      }

      default:
        log.info(`Unhandled event type: ${event.type}`);
    }

    return new Response(
      JSON.stringify({ received: true }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    log.error("Error processing webhook:", error);
    return new Response(
      JSON.stringify({ error: `Webhook handler failed: ${error.message}` }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
