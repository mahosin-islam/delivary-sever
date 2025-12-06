const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

const admin = require("firebase-admin");

const serviceAccount = require("./final-project-key.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

///paymetn method key
dotenv.config();
const app = express();

const stripe = require("stripe")(process.env.SCRIFT_SCREAT);

// const stripe = require("stripe")(process.env.SCRIFT_SCREAT);

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

const port = process.env.port || 5000;

// const crypto = require("crypto");

//Rendom key gened
// function generateTrackingId() {
//   const uuid = crypto.randomUUID();
//   return "PKG-" + uuid.split("-")[0].toUpperCase();
// }

//madel-ware //

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.VITE_USER}:${process.env.VITE_PASSWORD}@dream.gcatzqm.mongodb.net/?appName=Dream`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});
// veryfyTooken funtion

const varifyToken = async (req, res, next) => {
  const token = req.headers.authorization;
  if (!token) {
    return res.status(401).send({ message: "unAthorized access" });
  }

  try {
    const idTooken = token.split(" ")[1];
    const douced = await admin.auth().verifyIdToken(idTooken);
    console.log("docuded", douced);
    req.douced_email = douced.email;
    next();
  } catch (err) {
    res.status(403).send({ message: "not fined your token" });
  }
};

async function run() {
  try {
    // await client.connect();          //comit for deployvercel---1
    // Send a ping to confirm a successful connection

    const db = client.db("plant_Category");
    const plantsCollection = db.collection("plants");
    const orderCollection = db.collection("order");

    //HOme relatex API
    app.get("/", (req, res) => {
      res.send("Hello delivary  hoisn running");
    });

    app.post("/plants", async (req, res) => {
      const query = req.body;
      const result = await plantsCollection.insertOne(query);
      res.send(result);
    });
    app.get("/plants", async (req, res) => {
      const query = req.body;
      const result = await plantsCollection.find(query).toArray();
      res.send(result);
    });
    app.get("/plants/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await plantsCollection.findOne(query);
      res.send(result);
    });
    app.delete("/plants/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await plantsCollection.deleteOne(query);
      res.send(result);
    });

    //payment-session-empaymetn
    app.post("/create-checkout-session", async (req, res) => {
      const paymentInfo = req.body;

      const amount = parseInt(paymentInfo.Amount) * 100;

      const session = await stripe.checkout.sessions.create({
        line_items: [
          {
            price_data: {
              currency: "usd",
              unit_amount: amount,
              product_data: {
                name: paymentInfo?.name,
              },
            },
            quantity: paymentInfo?.quantity,
          },
        ],

        mode: "payment",
        metadata: {
          parselId: paymentInfo?.parselId,
          parselName: paymentInfo?.name,
          photo: paymentInfo?.photo,
          orderquentity: paymentInfo?.orderquentity,
        },
        customer_email: paymentInfo?.sellarInfo?.SellarEmail,

        success_url: `${process.env.PAYMENT_SUCCESS}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.SIDE_DOMAIN}/plant/${paymentInfo.parselId}`,
      });

      res.send({ url: session.url });
    });
    app.post("/payment-successs", async (req, res) => {
      const { sessionId } = req.body;
      const session = await stripe.checkout.sessions.retrieve(sessionId);

      //if need quentity then call this api
      // const lineItems = await stripe.checkout.sessions.listLineItems(sessionId);

      const order = await orderCollection.findOne({
        transationId: session.payment_intent,
      });

      if (order) {
        return res.send({
          message: "already axist this ifo",
        });
      }

      if (session.payment_status == "paid") {
        //  set mongodb-collection

        const orderquentity = session.metadata.orderquentity;
        const id = session.metadata.parselId;
        const quere = { _id: new ObjectId(id) };
        const resul = await plantsCollection.updateOne(quere, {
          $inc: { quantity: -orderquentity},
        });

        res.send(resul);
        const paymentInfo = {
          parseslId: session.metadata.parselId,
          parselName: session.metadata.parselName,
          parselPhoto: session.metadata.photo,
          transationId: session.payment_intent,
          customarEmail: session.customer_email,
          status: "pending",
          Amount: session.amount_total / 100,
          orderquentity: orderquentity,
        };
        const result = await orderCollection.insertOne(paymentInfo);
        res.send(result);
      }
    });
    app.get("/orders", async (req, res) => {
      const query = req.body;

      app.delete("/orders", async (req, res) => {
        const query = req.body;
        const result = await orderCollection.deleteMany(query);
        res.send(result);
      });

      const result = await orderCollection.find(query).toArray();
      res.send(result);
    });

    // await client.db("admin").command({ ping: 1 });   //comit for deployvercel---2
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // await client.close();      ---3
  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
