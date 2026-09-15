exports.handler = async function(event) {
  var id = event.queryStringParameters.id;
  if (!id) {
    return { statusCode: 302, headers: { Location: '/greeting.html' } };
  }
  return {
    statusCode: 302,
    headers: { Location: '/greeting.html?d=' + id }
  };
};
